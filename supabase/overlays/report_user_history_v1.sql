-- Additive portal read. Disabled until Staging qualification; no member contracts change.
begin;
set local lock_timeout='2s';
set local statement_timeout='15s';
create schema report_history_private;
revoke all on schema report_history_private from public,anon,authenticated,service_role,
 doji_employee,doji_business,doji_employee_application,doji_staging_development;
create table report_history_private.settings (
 singleton boolean primary key check(singleton), enabled boolean not null default false
);
insert into report_history_private.settings values(true,false);
alter table report_history_private.settings enable row level security;
revoke all on table report_history_private.settings from public,anon,authenticated,service_role,
 doji_employee,doji_business,doji_employee_application,doji_staging_development;
create index report_history_subject_page_idx on public.reports(reported_user_id,created_at desc,id desc);
create index report_history_appeal_page_idx on public.moderation_appeals(user_id,submitted_at desc,id desc);

create function public.admin_report_user_history_v1(p_report_id uuid,p_kind text default 'report',
 p_before_at timestamptz default null,p_before_id uuid default null,p_limit integer default 20)
returns jsonb language plpgsql security definer set search_path='' as $$
declare subject uuid; legal boolean; result jsonb;
begin
 if not exists(select 1 from report_history_private.settings where singleton and enabled) then
  raise exception using errcode='42501',message='Report history unavailable';end if;
 perform report_conversation_private.require_staff(p_report_id,false);
 select reported_user_id into subject from public.reports where id=p_report_id;
 if subject is null then raise exception using errcode='55000',message='Reported account unavailable';end if;
 if p_kind is null or p_kind not in ('report','decision','appeal') or p_limit is null
  or p_limit not between 1 and 20 or (p_before_at is null)<>(p_before_id is null)
  or (p_before_at is not null and not isfinite(p_before_at)) then
  raise exception using errcode='22023',message='Invalid history page';end if;
 legal:=public.admin_user_has_permission('legal.read');
 -- Never return reporter identities, statements, private evidence or decision rationales.
 -- The source report's current restricted queue governs every related history entry.
 if p_kind='report' then
  select coalesce(jsonb_agg(to_jsonb(q) order by q.at desc,q.id desc),'[]') into result from(
   select r.id,r.id report_id,ref.reference,r.created_at at,r.status state,
    r.reason policy,null::text action,null::text severity
   from public.reports r left join public.admin_report_triage t on t.report_id=r.id
   left join portal_reference_private.records ref on ref.kind='report' and ref.record_id=r.id
   where r.reported_user_id=subject and (legal or coalesce(t.queue,'moderation')<>'restricted_safety')
    and (p_before_at is null or (r.created_at,r.id)<(p_before_at,p_before_id))
   order by r.created_at desc,r.id desc limit p_limit+1) q;
 elsif p_kind='decision' then
  select coalesce(jsonb_agg(to_jsonb(q) order by q.at desc,q.id desc),'[]') into result from(
   select d.id,d.report_id,ref.reference,d.decided_at at,d.state,d.policy_code policy,d.action,d.severity
   from public.moderation_decisions d join public.reports r on r.id=d.report_id
   left join public.admin_report_triage t on t.report_id=r.id
   left join portal_reference_private.records ref on ref.kind='report' and ref.record_id=r.id
   where d.affected_user_id=subject and (legal or coalesce(t.queue,'moderation')<>'restricted_safety')
    and (p_before_at is null or (d.decided_at,d.id)<(p_before_at,p_before_id))
   order by d.decided_at desc,d.id desc limit p_limit+1) q;
 else
  select coalesce(jsonb_agg(to_jsonb(q) order by q.at desc,q.id desc),'[]') into result from(
   select a.id,d.report_id,ref.reference,a.submitted_at at,a.status state,
    d.policy_code policy,d.action,d.severity
   from public.moderation_appeals a join public.moderation_decisions d on d.id=a.decision_id
   join public.reports r on r.id=d.report_id
   left join public.admin_report_triage t on t.report_id=r.id
   left join portal_reference_private.records ref on ref.kind='appeal' and ref.record_id=a.id
   where a.user_id=subject and (legal or coalesce(t.queue,'moderation')<>'restricted_safety')
    and (p_before_at is null or (a.submitted_at,a.id)<(p_before_at,p_before_id))
   order by a.submitted_at desc,a.id desc limit p_limit+1) q;
 end if;
 return jsonb_build_object('contract_version',1,'report_id',p_report_id,'subject_id',subject,
  'kind',p_kind,'items',result);
end$$;
revoke all on function public.admin_report_user_history_v1(uuid,text,timestamptz,uuid,integer)
 from public,anon,authenticated,service_role,doji_employee,doji_business,doji_employee_application,doji_staging_development;
grant execute on function public.admin_report_user_history_v1(uuid,text,timestamptz,uuid,integer) to doji_employee;
commit;
