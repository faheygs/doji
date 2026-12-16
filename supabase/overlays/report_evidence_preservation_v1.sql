-- Staging qualification candidate. Admission stays disabled until BOTH shared
-- cleanup callers are qualified with MODERATION_MEDIA_CLEANUP_ENABLED=true.
begin;
set local lock_timeout='2s';
set local statement_timeout='15s';
create schema report_evidence_private;
revoke all on schema report_evidence_private from public,anon,authenticated,service_role,doji_employee;
create table report_evidence_private.settings (
 singleton boolean primary key default true check(singleton),
 capture_enabled boolean not null default false,
 presentation_enabled boolean not null default false
);
insert into report_evidence_private.settings values(true,false,false);
-- Deliberately no cascading deletion or automatic expiry. Closure is NOT an
-- evidence-release instruction: an appeal may still be submitted afterwards.
create table report_evidence_private.snapshots (
 report_id uuid primary key references public.reports(id) on delete restrict,
 target_kind text not null check(target_kind in ('post','comment','poll_response')),
 target_id uuid not null,
 captured_at timestamptz not null default clock_timestamp(),
 evidence jsonb not null,
 context jsonb not null,
 restricted boolean not null default false
);
create table report_evidence_private.assets (
 report_id uuid not null references report_evidence_private.snapshots(report_id) on delete restrict,
 slot text not null check(slot in ('photo','front_photo','video')),
 bucket text not null check(bucket='post-media'),
 object_path text not null,
 original jsonb,
 gap text check(gap in ('invalid_reference','object_missing','identity_unavailable','cleanup_reserved')),
 check((original is not null)=(gap is null)),
 primary key(report_id,slot)
);
create index report_evidence_asset_path on report_evidence_private.assets(bucket,object_path);
create index report_evidence_target on report_evidence_private.snapshots(target_kind,target_id);
create table report_evidence_private.rollback_definitions (
 signature text primary key, definition text not null, installed_md5 text
);
alter table report_evidence_private.settings enable row level security;
alter table report_evidence_private.snapshots enable row level security;
alter table report_evidence_private.assets enable row level security;
alter table report_evidence_private.rollback_definitions enable row level security;
revoke all on all tables in schema report_evidence_private from public,anon,authenticated,service_role,doji_employee;

create function report_evidence_private.held(p_bucket text,p_path text) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from report_evidence_private.assets where bucket=p_bucket and object_path=p_path and original is not null);
$$;

create function report_evidence_private.capture() returns trigger
language plpgsql security definer set search_path='' as $$
declare p public.posts%rowtype; c public.comments%rowtype; v public.poll_votes%rowtype;
 target uuid; body jsonb; context jsonb; asset record; path text; stored storage.objects%rowtype;
begin
 if not exists(select 1 from report_evidence_private.settings where singleton and capture_enabled)
  or new.target_kind not in ('post','comment','poll_response') then return new;end if;
 -- SHARE serializes intake with edits/deletion, not merely FK key changes.
 if new.target_kind='post' then
  select * into p from public.posts where id=new.post_id for share;
  if not found then return new;end if;
  target:=p.id;
  body:=jsonb_build_object('kind','post','exists',true,'caption',p.caption,
   'moderation_status',p.moderation_status);
  context:=jsonb_build_object('content_created_at',p.created_at,'original_audience',p.visibility);
 elsif new.target_kind='comment' then
  select * into c from public.comments where id=new.comment_id for share;
  if not found then return new;end if;
  target:=c.id;
  body:=jsonb_build_object('kind','comment','exists',true,'body',c.body,
   'moderation_status',c.moderation_status);
  context:=jsonb_build_object('content_created_at',c.created_at);
 else
  select * into v from public.poll_votes where id=new.poll_vote_id for share;
  if not found then return new;end if;
  target:=v.id;
  body:=jsonb_build_object('kind','poll_response','exists',true,'custom_text',v.custom_text,
   'moderation_status',v.moderation_status);
  context:=jsonb_build_object('content_created_at',v.created_at);
 end if;
 insert into report_evidence_private.snapshots(report_id,target_kind,target_id,evidence,context,restricted)
  values(new.id,new.target_kind,target,body,context,exists(select 1 from public.admin_report_triage
   where report_id=new.id and queue<>'moderation'));
 if new.target_kind<>'post' then return new;end if;
 for asset in select * from (values ('photo',p.photo_url),('front_photo',p.front_photo_url),
  ('video',p.video_url)) a(slot,url) where url is not null order by url loop
  path:=public.public_storage_object_path(asset.url,'post-media');
  if path is null then
   insert into report_evidence_private.assets values(new.id,asset.slot,'post-media','',null,'invalid_reference');
   continue;
  end if;
  -- Same fence used by cleanup reservations; never acquire a hold after an
  -- irreversible Storage deletion has already been authorized.
  if not pg_try_advisory_xact_lock(hashtextextended('moderation-media:post-media:'||path,0)) then
   raise exception 'Evidence operation in progress; retry report' using errcode='55P03';end if;
  if exists(select 1 from public.media_cleanup_reservations where bucket='post-media' and object_path=path) then
   insert into report_evidence_private.assets values(new.id,asset.slot,'post-media',path,null,'cleanup_reserved');
   continue;
  end if;
  select * into stored from storage.objects where bucket_id='post-media' and name=path for share;
  if not found then
   insert into report_evidence_private.assets values(new.id,asset.slot,'post-media',path,null,'object_missing');
   continue;
  end if;
  if stored.version is null or stored.metadata->>'mimetype' is null
   or coalesce(stored.metadata->>'size','') !~ '^[1-9][0-9]*$' then
   insert into report_evidence_private.assets values(new.id,asset.slot,'post-media',path,null,'identity_unavailable');
   continue;
  end if;
  insert into report_evidence_private.assets values(new.id,asset.slot,'post-media',path,
   jsonb_build_object('id',stored.id,'version',stored.version,'size',(stored.metadata->>'size')::bigint,
    'mime',stored.metadata->>'mimetype'),null);
 end loop;
 return new;
end$$;
create trigger report_evidence_intake after insert on public.reports
 for each row execute function report_evidence_private.capture();

-- Preserve the strongest classification even if triage is subsequently reset.
create function report_evidence_private.restrict_snapshot() returns trigger
language plpgsql security definer set search_path='' as $$begin
 if new.queue<>'moderation' or (tg_op='UPDATE' and old.queue<>'moderation') then
  update report_evidence_private.snapshots set restricted=true where report_id=new.report_id;
 end if;return new;
end$$;
create trigger report_evidence_restriction after insert or update of queue on public.admin_report_triage
 for each row execute function report_evidence_private.restrict_snapshot();

-- Extend the existing fences rather than creating a parallel deletion path.
do $patch$declare f record; original text; replacement text; anchor text; begin
 for f in select * from (values
  ('public.moderation_media_is_frozen_v1(text,text)',
   'select exists(select 1 from public.moderation_media_objects',
   'select report_evidence_private.held(p_bucket,p_path) or exists(select 1 from public.moderation_media_objects'),
  ('public.claim_media_cleanup_v1(text,text[])',
   'if exists(select 1 from public.moderation_media_objects m where m.bucket=p_bucket and m.object_path=path) then continue; end if;',
   'if report_evidence_private.held(p_bucket,path) or exists(select 1 from public.moderation_media_objects m where m.bucket=p_bucket and m.object_path=path) then continue; end if;'),
  ('public.check_media_cleanup_lease_v1(text,text,uuid)',
   'and not exists(select 1 from public.moderation_media_objects',
   'and not report_evidence_private.held(p_bucket,p_path) and not exists(select 1 from public.moderation_media_objects')
 ) p(signature,anchor,replacement) loop
  original:=pg_get_functiondef(f.signature::regprocedure);
  if length(original)-length(replace(original,f.anchor,''))<>length(f.anchor) then
   raise exception 'Evidence fence baseline changed: %',f.signature;end if;
  insert into report_evidence_private.rollback_definitions(signature,definition) values(f.signature,original);
  execute replace(original,f.anchor,f.replacement);
 end loop;
 original:=pg_get_functiondef('public.claim_media_cleanup_candidates_v1(text,integer)'::regprocedure);
 replacement:=original;
 foreach anchor in array array['m.bucket=i.bucket_id and m.object_path=i.object_path',
  'm.bucket=p.bucket_id and m.object_path=p.object_path'] loop
  if length(original)-length(replace(original,anchor,''))<>length(anchor) then
   raise exception 'Cleanup candidate baseline changed';end if;
  replacement:=replace(replacement,'and not exists(select 1 from public.moderation_media_objects m where '||anchor||')',
   'and not report_evidence_private.held('||case when anchor like '%=i.%' then 'i' else 'p' end||'.bucket_id,'||
    case when anchor like '%=i.%' then 'i' else 'p' end||'.object_path) and not exists(select 1 from public.moderation_media_objects m where '||anchor||')');
 end loop;
 if replacement=original then raise exception 'Cleanup candidate patch missing';end if;
 insert into report_evidence_private.rollback_definitions(signature,definition)
  values('public.claim_media_cleanup_candidates_v1(text,integer)',original);
 execute replacement;
 update report_evidence_private.rollback_definitions set installed_md5=md5(pg_get_functiondef(signature::regprocedure));
end$patch$;
revoke all on all functions in schema report_evidence_private from public,anon,authenticated,service_role,doji_employee;
commit;
