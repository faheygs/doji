-- Staging qualification only. UUID identity, source rows and existing reads remain authoritative.
begin;
set local lock_timeout='2s';
set local statement_timeout='15s';
create schema portal_reference_private;
revoke all on schema portal_reference_private from public,anon,authenticated,service_role;
create table portal_reference_private.settings (
 singleton boolean primary key default true check(singleton), enabled boolean not null default false
);
insert into portal_reference_private.settings values(true,false);
create table portal_reference_private.records (
 kind text not null check(kind in ('report','appeal','suggestion','business_application','external_intake','business_privacy')),
 record_id uuid not null,
 number bigint generated always as identity (no cycle),
 reference text generated always as (
  case kind when 'report' then 'RPT' when 'appeal' then 'APL' when 'suggestion' then 'DJ'
   when 'business_application' then 'BIZ' when 'external_intake' then 'SAFE' when 'business_privacy' then 'PRV' end
  ||'-'||case when length(number::text)<4 then lpad(number::text,4,'0') else number::text end
 ) stored not null,
 primary key(kind,record_id), unique(number), unique(reference)
);
alter table portal_reference_private.settings enable row level security;
alter table portal_reference_private.records enable row level security;
revoke all on all tables in schema portal_reference_private from public,anon,authenticated,service_role;
revoke all on all sequences in schema portal_reference_private from public,anon,authenticated,service_role;

-- One indexed insert inside the source transaction; no network, outbox or source-row update.
create function portal_reference_private.capture() returns trigger
language plpgsql security definer set search_path='' as $$begin
 if exists(select 1 from portal_reference_private.settings where singleton and enabled) then
  insert into portal_reference_private.records(kind,record_id) values(tg_argv[0],new.id)
   on conflict(kind,record_id) do nothing;
 end if;
 return new;
end$$;
revoke all on function portal_reference_private.capture() from public,anon,authenticated,service_role;

create trigger portal_record_reference after insert on public.reports
 for each row execute function portal_reference_private.capture('report');
create trigger portal_record_reference after insert on public.moderation_appeals
 for each row execute function portal_reference_private.capture('appeal');
create trigger portal_record_reference after insert on public.challenge_suggestions
 for each row execute function portal_reference_private.capture('suggestion');
create trigger portal_record_reference after insert on business_private.applications
 for each row execute function portal_reference_private.capture('business_application');
create trigger portal_record_reference after insert on public.safety_removal_cases
 for each row execute function portal_reference_private.capture('external_intake');
create trigger portal_record_reference after insert on business_private.privacy_cases
 for each row execute function portal_reference_private.capture('business_privacy');

-- Owner-only bounded backfill. Retrying never replaces a committed reference.
create function portal_reference_private.backfill() returns integer
language plpgsql security definer set search_path='' as $$declare affected integer;begin
 with sources as (
  (select 'report'::text kind,s.id,s.created_at at from public.reports s where not exists
   (select 1 from portal_reference_private.records r where r.kind='report' and r.record_id=s.id) order by s.created_at,s.id limit 500)
  union all (select 'appeal',s.id,s.submitted_at from public.moderation_appeals s where not exists
   (select 1 from portal_reference_private.records r where r.kind='appeal' and r.record_id=s.id) order by s.submitted_at,s.id limit 500)
  union all (select 'suggestion',s.id,s.created_at from public.challenge_suggestions s where not exists
   (select 1 from portal_reference_private.records r where r.kind='suggestion' and r.record_id=s.id) order by s.created_at,s.id limit 500)
  union all (select 'business_application',s.id,s.created_at from business_private.applications s where not exists
   (select 1 from portal_reference_private.records r where r.kind='business_application' and r.record_id=s.id) order by s.created_at,s.id limit 500)
  union all (select 'external_intake',s.id,s.received_at from public.safety_removal_cases s where not exists
   (select 1 from portal_reference_private.records r where r.kind='external_intake' and r.record_id=s.id) order by s.received_at,s.id limit 500)
  union all (select 'business_privacy',s.id,s.received_at from business_private.privacy_cases s where not exists
   (select 1 from portal_reference_private.records r where r.kind='business_privacy' and r.record_id=s.id) order by s.received_at,s.id limit 500)
 ) insert into portal_reference_private.records(kind,record_id)
 select s.kind,s.id from sources s where not exists(select 1 from portal_reference_private.records r
  where r.kind=s.kind and r.record_id=s.id) order by s.at,s.kind,s.id limit 500
 on conflict(kind,record_id) do nothing;
 get diagnostics affected=row_count;return affected;
end$$;
revoke all on function portal_reference_private.backfill() from public,anon,authenticated,service_role;

-- Called only after the existing authorized read succeeds, never exposed as an ID lookup API.
create function portal_reference_private.project(p_name text,p_args jsonb,p_result jsonb) returns jsonb
language plpgsql stable security definer set search_path='' as $$declare k text; items jsonb; ref text;begin
 if not exists(select 1 from portal_reference_private.settings where singleton and enabled)
  or p_result is null then return p_result;end if;
 if p_name in ('get_admin_staff_work_page_v1','get_admin_staff_work_page_conversation_v1',
  'get_admin_personal_work_page_v1','get_admin_personal_work_page_conversation_v1',
  'get_admin_safety_work_page_v1','get_admin_owned_work_page_v1') then
  if jsonb_typeof(p_result->'items') is distinct from 'array' or jsonb_array_length(p_result->'items')>50 then
   raise exception 'Unexpected reference page';end if;
  select coalesce(jsonb_agg(e.value||jsonb_build_object('reference',r.reference) order by e.ordinality),'[]'::jsonb)
  into items from jsonb_array_elements(p_result->'items') with ordinality e(value,ordinality)
  left join portal_reference_private.records r on r.kind=e.value->>'kind' and r.record_id=(e.value->>'id')::uuid;
  return jsonb_set(p_result,'{items}',items);
 end if;
 if p_name='get_admin_appeal_case_v1' then
  select reference into ref from portal_reference_private.records
   where kind='appeal' and record_id=(p_result#>>'{appeal,id}')::uuid;
  return jsonb_set(p_result||jsonb_build_object('reference',ref),'{report_case}',
   portal_reference_private.project('get_admin_report_case_v3','{}',p_result->'report_case'));
 end if;
 k:=case p_name when 'get_admin_report_case_v3' then 'report'
  when 'get_admin_business_application_v1' then 'business_application'
  when 'get_admin_safety_removal_v1' then 'external_intake'
  when 'get_admin_editorial_item_v1' then case when p_args->>'p_kind'='suggestions' then 'suggestion' end end;
 if k is null or p_result->>'id' is null then return p_result;end if;
 select reference into ref from portal_reference_private.records where kind=k and record_id=(p_result->>'id')::uuid;
 return p_result||jsonb_build_object('reference',ref);
end$$;
revoke all on function portal_reference_private.project(text,jsonb,jsonb) from public,anon,authenticated,service_role;
commit;
