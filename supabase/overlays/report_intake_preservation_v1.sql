-- Additive Staging qualification. Member RPCs and source report rows are unchanged.
begin;
set local lock_timeout='2s';
set local statement_timeout='15s';
do $$begin
 if md5(pg_get_functiondef('portal_reference_private.project(text,jsonb,jsonb)'::regprocedure))
  <> '78cbd3a24e47705c334c42bf95ef548c' then
  raise exception 'Authorized projection baseline changed';end if;
end$$;
create schema report_intake_private;
revoke all on schema report_intake_private from public,anon,authenticated,service_role;
create table report_intake_private.settings (
 singleton boolean primary key default true check(singleton), enabled boolean not null default false
);
insert into report_intake_private.settings values(true,false);
create table report_intake_private.statements (
 -- Follow the authoritative report's retention/deletion lifecycle; do not create
 -- a second, orphaned store of reporter text after an authorized report purge.
 report_id uuid primary key references public.reports(id) on delete cascade,
 statement text,
 provenance text not null check(provenance in ('intake','pending_backfill','legacy_unavailable')),
 captured_at timestamptz not null default clock_timestamp(),
 check(provenance<>'legacy_unavailable' or statement is null)
);
alter table report_intake_private.settings enable row level security;
alter table report_intake_private.statements enable row level security;
revoke all on all tables in schema report_intake_private from public,anon,authenticated,service_role;

create function report_intake_private.capture() returns trigger
language plpgsql security definer set search_path='' as $$begin
 if exists(select 1 from report_intake_private.settings where singleton and enabled) then
  insert into report_intake_private.statements(report_id,statement,provenance)
   values(new.id,new.notes,'intake');
 end if;
 return new;
end$$;
revoke all on function report_intake_private.capture() from public,anon,authenticated,service_role;
create trigger report_original_intake after insert on public.reports
 for each row execute function report_intake_private.capture();

-- Lock excludes a concurrent decision between provenance verification and capture.
-- No historical decision reason is ever relabelled as reporter testimony.
lock table public.reports in share row exclusive mode;
do $$begin
 if (select count(*) from (select id from public.reports limit 1001) bounded)>1000 then
  raise exception 'Staging intake backfill exceeds reviewed bound';end if;
end$$;
insert into report_intake_private.statements(report_id,statement,provenance)
select r.id,
 case when r.status='pending' and not exists(select 1 from public.moderation_decisions d where d.report_id=r.id)
  then r.notes end,
 case when r.status='pending' and not exists(select 1 from public.moderation_decisions d where d.report_id=r.id)
  then 'pending_backfill' else 'legacy_unavailable' end
from public.reports r;

-- Reuses the post-authorization projection. UUIDs, cursor order, scope, and limits
-- stay owned by the existing read. No direct lookup grant or per-row HTTP reads.
alter function portal_reference_private.project(text,jsonb,jsonb) rename to project_before_intake_v1;
create function portal_reference_private.project(p_name text,p_args jsonb,p_result jsonb) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb; items jsonb; statement text;
begin
 result:=portal_reference_private.project_before_intake_v1(p_name,p_args,p_result);
 if result is null or not exists(select 1 from report_intake_private.settings where singleton and enabled)
  then return result;end if;
 if p_name='get_admin_report_case_v3' then
  select s.statement into statement from report_intake_private.statements s where s.report_id=(result->>'id')::uuid;
  return result||jsonb_build_object('reporter_statement_contract',1,'reporter_statement',statement);
 end if;
 if p_name='admin_report_user_history_v2' and coalesce(p_args->>'p_kind','report')='report' then
  if jsonb_array_length(result->'items')>51 then raise exception 'Unbounded report history';end if;
  select coalesce(jsonb_agg(e.value||jsonb_build_object('context',(e.value->'context')||
   jsonb_build_object('statement',s.statement,'statement_source','preserved_intake')) order by e.ordinality),'[]')
  into items from jsonb_array_elements(result->'items') with ordinality e(value,ordinality)
  left join report_intake_private.statements s on s.report_id=(e.value->>'report_id')::uuid;
  return jsonb_set(result,'{items}',items);
 end if;
 if p_name in ('get_admin_staff_work_page_v1','get_admin_staff_work_page_conversation_v1',
  'get_admin_personal_work_page_v1','get_admin_personal_work_page_conversation_v1',
  'get_admin_safety_work_page_v1','get_admin_owned_work_page_v1') then
  if jsonb_array_length(result->'items')>50 then raise exception 'Unbounded report queue';end if;
  select coalesce(jsonb_agg(case when r.id is null then e.value else e.value||jsonb_build_object('subject',
   case r.reason
    when 'bullying_harassment' then 'Bullying or unwanted contact'
    when 'self_harm' then 'Suicide, self-harm or eating disorders'
    when 'violence_hate_exploitation' then 'Violence, hate or exploitation'
    when 'restricted_goods' then 'Selling or promoting restricted items'
    when 'sexual_content' then 'Nudity or sexual activity'
    when 'spam_scam' then 'Scam, fraud or spam'
    when 'intellectual_property' then 'Intellectual property'
    when 'privacy' then 'Privacy violation'
    when 'impersonation' then 'Impersonation' else 'Other concern' end
   ||' · '||case r.target_kind when 'post' then 'Post' when 'comment' then 'Comment'
    when 'poll_response' then 'Poll response' when 'profile_photo' then 'Profile photo'
    when 'account' then 'Account' else 'Content' end) end order by e.ordinality),'[]')
  into items from jsonb_array_elements(result->'items') with ordinality e(value,ordinality)
  left join public.reports r on e.value->>'kind'='report' and r.id=(e.value->>'id')::uuid;
  return jsonb_set(result,'{items}',items);
 end if;
 return result;
end$$;
revoke all on function portal_reference_private.project(text,jsonb,jsonb) from public,anon,authenticated,service_role;
-- Activation follows isolated tests and live read-only preflight, separately.
commit;
