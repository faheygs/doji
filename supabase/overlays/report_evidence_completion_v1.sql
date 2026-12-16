-- Separately qualified completion correction; does not remove media or enable jobs.
begin;
set local lock_timeout='2s';
set local statement_timeout='15s';
do $patch$
declare target_signature text:='public.report_media_revocation_complete_v1(uuid)'; original text; replacement text;
 anchor text:=$anchor$  select * into target from public.posts where id=decision.content_id;
  if not found then return false; end if;$anchor$;
begin
 original:=pg_get_functiondef(target_signature::regprocedure);
 if md5(original)<>'7d5634971f77daf779cc26f349495fcb' then
  raise exception 'Completion baseline changed';end if;
 if length(original)-length(replace(original,anchor,''))<>length(anchor) then
  raise exception 'Completion target anchor changed';end if;
 insert into report_evidence_private.rollback_definitions(signature,definition)
 values(target_signature,original);
 replacement:=replace(original,anchor,$replacement$  select * into target from public.posts where id=decision.content_id;
  if not found then
   -- Intake capture owns the complete slot set independently of post retention.
   -- A missing snapshot is unknown, never proof of a text-only/deleted target.
   if not exists(select 1 from report_evidence_private.snapshots s
    where s.report_id=p_report and s.target_kind='post' and s.target_id=decision.content_id
    and s.evidence->>'kind'='post' and s.evidence->'exists'='true'::jsonb) then return false;end if;
   if exists(select 1 from report_evidence_private.assets a where a.report_id=p_report
    and (a.gap is not null or a.original is null)) then return false;end if;
   select count(*) into expected from report_evidence_private.assets where report_id=p_report;
   if (select count(*) from public.moderation_media_decisions where decision_id=decision.id)<>expected
    then return false;end if;
   -- Every captured slot must match this decision and the exact archived identity.
   -- Counts alone could accept a different photo, a duplicate slot or a restoration.
   return not exists(select 1 from report_evidence_private.assets a where a.report_id=p_report
    and (select count(*) from public.moderation_media_decisions l
     join public.moderation_media_objects m on m.id=l.object_id
     join storage.objects archive on archive.bucket_id='moderation-evidence'
      and archive.name=m.id::text||'/original'
     where l.decision_id=decision.id and l.slot=a.slot and m.bucket=a.bucket
      and m.object_path=a.object_path and m.original=a.original
      and public.public_storage_object_path(l.original_url,a.bucket)=a.object_path
      and m.phase='revoked' and m.desired='restricted' and m.revoked_at is not null
      and m.archive_proof->>'sha256' ~ '^[a-f0-9]{64}$'
      and m.archive_proof->'size'=a.original->'size'
      and archive.id::text=m.archive_proof#>>'{evidenceIdentity,id}'
      and archive.version=m.archive_proof#>>'{evidenceIdentity,version}'
      and archive.metadata->>'size'=m.archive_proof#>>'{evidenceIdentity,size}'
      and archive.metadata->>'mimetype'=m.archive_proof#>>'{evidenceIdentity,mime}'
      and m.archive_proof#>'{evidenceIdentity,size}'=a.original->'size'
      and m.archive_proof#>'{evidenceIdentity,mime}'=a.original->'mime'
      and not exists(select 1 from storage.objects o where o.bucket_id=m.bucket and o.name=m.object_path)
    )<>1);
  end if;$replacement$);
 execute replacement;
 update report_evidence_private.rollback_definitions r
  set installed_md5=md5(pg_get_functiondef(target_signature::regprocedure)) where r.signature=target_signature;
end$patch$;
-- The command also checks logical removal before the media-closure trigger runs.
-- Admit only a deleted, preserved post whose exact revocation proof passed above.
do $patch$
declare target_signature text:='public.admin_safety_removal_command_v1(uuid,bigint,uuid,jsonb)'; original text;
 anchor text:=$anchor$when 'post' then exists(select 1 from public.posts p where p.id=report.post_id and p.moderation_status='removed')$anchor$;
begin
 original:=pg_get_functiondef(target_signature::regprocedure);
 if md5(original)<>'ce9b73f45b2becc6c89e9a4edcac1bd0'
  or length(original)-length(replace(original,anchor,''))<>length(anchor) then
  raise exception 'Removal command baseline changed';end if;
 insert into report_evidence_private.rollback_definitions(signature,definition) values(target_signature,original);
 execute replace(original,anchor,anchor||$replacement$
     or (report.post_id is null and public.report_media_revocation_complete_v1(report.id)
      and exists(select 1 from report_evidence_private.snapshots s
       where s.report_id=report.id and s.target_kind='post'
        and not exists(select 1 from public.posts p where p.id=s.target_id)))$replacement$);
 update report_evidence_private.rollback_definitions r
  set installed_md5=md5(pg_get_functiondef(target_signature::regprocedure)) where r.signature=target_signature;
end$patch$;
commit;
