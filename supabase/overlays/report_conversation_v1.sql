-- Additive candidate. Disabled until isolated and hosted Staging qualification.
-- No delivery providers, member Auth changes or historical report backfill.
begin;
set local lock_timeout='2s';
set local statement_timeout='15s';
create schema report_conversation_private;
revoke all on schema report_conversation_private from public,anon,authenticated,service_role,
 doji_employee,doji_business,doji_employee_application,doji_staging_development;
create table report_conversation_private.settings (
 singleton boolean primary key check(singleton), enabled boolean not null default false
);
insert into report_conversation_private.settings values(true,false);
create table report_conversation_private.requests (
 id uuid primary key, report_id uuid not null references public.reports(id) on delete restrict,
 requested_by uuid not null references portal_identity_private.staff_actors(id) on delete restrict,
 question text not null check(char_length(question) between 10 and 1000 and question=btrim(question)),
 follow_up date check(follow_up between date '1900-01-01' and date '2099-12-31'),
 created_at timestamptz not null default clock_timestamp(),
 response text check(char_length(response) between 1 and 2000 and response=btrim(response)),
 responded_at timestamptz, response_key text check(char_length(response_key) between 16 and 160),
 check((response is null and responded_at is null and response_key is null) or
       (response is not null and responded_at is not null and response_key is not null))
);
create unique index report_information_one_pending_idx on report_conversation_private.requests(report_id)
 where responded_at is null;
create index report_information_thread_idx on report_conversation_private.requests(report_id,created_at desc,id desc);
create table report_conversation_private.escalations (
 id uuid primary key, report_id uuid not null references public.reports(id) on delete restrict,
 actor_id uuid not null references portal_identity_private.staff_actors(id) on delete restrict,
 reason text not null check(char_length(reason) between 10 and 1000 and reason=btrim(reason)),
 created_at timestamptz not null default clock_timestamp()
);
create index report_escalation_history_idx on report_conversation_private.escalations(report_id,created_at desc,id desc);
alter table report_conversation_private.escalations enable row level security;
alter table report_conversation_private.settings enable row level security;
alter table report_conversation_private.requests enable row level security;
revoke all on all tables in schema report_conversation_private from public,anon,authenticated,service_role,
 doji_employee,doji_business,doji_employee_application,doji_staging_development;

create function report_conversation_private.require_enabled() returns void
language plpgsql security definer set search_path='' as $$begin
 perform 1 from report_conversation_private.settings where singleton and enabled for share;
 if not found then raise exception using errcode='42501',message='Report conversations unavailable';end if;
end$$;

create function report_conversation_private.require_staff(p_report_id uuid,p_write boolean) returns uuid
language plpgsql security definer set search_path='' as $$declare uid uuid:=auth.uid();begin
 perform report_conversation_private.require_enabled();
 -- Existing employee permission checks own hosted MFA and the private Dev context.
 if uid is null or not public.admin_user_has_permission('moderation.read') or
  (p_write and not public.admin_user_has_permission('moderation.write')) or
  not exists(select 1 from portal_identity_private.staff_actors where id=uid and employee_principal_id=uid and legacy_auth_id is null) or
  not exists(select 1 from public.reports where id=p_report_id) or
  (exists(select 1 from public.admin_report_triage where report_id=p_report_id and queue='restricted_safety')
   and not public.admin_user_has_permission('legal.read')) then
  raise exception using errcode='42501',message='Report access denied';end if;
 return uid;
end$$;

create function report_conversation_private.require_member() returns uuid
language plpgsql security definer set search_path='' as $$declare uid uuid:=auth.uid();begin
 perform report_conversation_private.require_enabled();
 if uid is null or auth.role() is distinct from 'authenticated' or
  not exists(select 1 from public.profiles where id=uid) then
  raise exception using errcode='42501',message='Member access required';end if;
 return uid;
end$$;

create function report_conversation_private.project(p report_conversation_private.requests) returns jsonb
language sql immutable set search_path='' as $$
 select jsonb_build_object('id',p.id,'report_id',p.report_id,'question',p.question,
  'created_at',p.created_at,'response',p.response,'responded_at',p.responded_at)
$$;

create function report_conversation_private.emit(p_report_id uuid,p_request_id uuid) returns void
language plpgsql security definer set search_path='' as $$declare reporter uuid;begin
 select reporter_id into reporter from public.reports where id=p_report_id;
 if reporter is not null then
  perform public.enqueue_domain_event('user:'||reporter||':events','report.conversation.changed',p_report_id,
   jsonb_build_object('reportId',p_report_id,'requestId',p_request_id),null);
 end if;
 -- Updating the existing triage timestamp drives its permission-scoped staff hint.
 update public.admin_report_triage set updated_at=clock_timestamp() where report_id=p_report_id;
end$$;

create function public.member_report_conversations_v1(p_before_at timestamptz default null,
 p_before_id uuid default null,p_limit integer default 20) returns jsonb
language plpgsql security definer set search_path='' as $$declare uid uuid; result jsonb;begin
 uid:=report_conversation_private.require_member();
 if p_limit is null or p_limit not between 1 and 50 or (p_before_at is null)<>(p_before_id is null) then
  raise exception using errcode='22023',message='Invalid page';end if;
 select coalesce(jsonb_agg(report_conversation_private.project(q) order by q.created_at desc,q.id desc),'[]') into result
 from(select q.* from report_conversation_private.requests q join public.reports r on r.id=q.report_id
  where r.reporter_id=uid and (p_before_at is null or (q.created_at,q.id)<(p_before_at,p_before_id))
  order by q.created_at desc,q.id desc limit p_limit+1) q;
 return jsonb_build_object('items',result,'contract_version',1);
end$$;

create function public.admin_report_conversation_v1(p_report_id uuid,p_before_at timestamptz default null,
 p_before_id uuid default null,p_limit integer default 20) returns jsonb
language plpgsql security definer set search_path='' as $$declare result jsonb;waiting uuid;begin
 perform report_conversation_private.require_staff(p_report_id,false);
 if p_limit is null or p_limit not between 1 and 50 or (p_before_at is null)<>(p_before_id is null) then
  raise exception using errcode='22023',message='Invalid page';end if;
 select id into waiting from report_conversation_private.requests where report_id=p_report_id and responded_at is null;
 select coalesce(jsonb_agg(report_conversation_private.project(q)||jsonb_build_object('follow_up',q.follow_up)
  order by q.created_at desc,q.id desc),'[]') into result
 from(select q.* from report_conversation_private.requests q where q.report_id=p_report_id
  and (p_before_at is null or (q.created_at,q.id)<(p_before_at,p_before_id))
  order by q.created_at desc,q.id desc limit p_limit+1) q;
 return jsonb_build_object('items',result,'waiting_request_id',waiting,'report_id',p_report_id,'contract_version',1,
  'escalation',(select jsonb_build_object('id',e.id,'reason',e.reason,'created_at',e.created_at)
   from report_conversation_private.escalations e where e.report_id=p_report_id order by e.created_at desc,e.id desc limit 1));
end$$;

revoke all on all functions in schema report_conversation_private from public,anon,authenticated,service_role,
 doji_employee,doji_business,doji_employee_application,doji_staging_development;
revoke all on function public.member_report_conversations_v1(timestamptz,uuid,integer),
 public.admin_report_conversation_v1(uuid,timestamptz,uuid,integer)
 from public,anon,authenticated,service_role,doji_employee,doji_business,doji_employee_application,doji_staging_development;
grant execute on function public.member_report_conversations_v1(timestamptz,uuid,integer) to authenticated;
grant execute on function public.admin_report_conversation_v1(uuid,timestamptz,uuid,integer) to doji_employee;
commit;
