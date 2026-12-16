-- Workflow attention only. Does not quarantine content or change access/ownership.
begin;
set local lock_timeout='2s';
set local statement_timeout='8s';
create function public.admin_escalate_report_workflow_v1(p_report_id uuid,p_command_id uuid,p_reason text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid;r public.reports%rowtype;e report_conversation_private.escalations%rowtype;begin
 uid:=report_conversation_private.require_staff(p_report_id,true);
 if p_command_id is null or p_reason is null or p_reason<>btrim(p_reason) or char_length(p_reason) not between 10 and 1000 then
  raise exception using errcode='22023',message='Enter an escalation reason';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_report_id::text,0));
 select * into r from public.reports where id=p_report_id for update;
 select * into e from report_conversation_private.escalations where id=p_command_id;
 if found then
  if e.report_id<>p_report_id or e.actor_id<>uid or e.reason<>p_reason then
   raise exception using errcode='22023',message='Escalation key already used';end if;
  return jsonb_build_object('request_id',e.id,'report_id',e.report_id,'replayed',true);
 end if;
 if r.status<>'pending' or not exists(select 1 from public.admin_report_triage where report_id=p_report_id and assigned_to=uid) then
  raise exception using errcode='55000',message='Open report must be assigned to you';end if;
 insert into report_conversation_private.escalations(id,report_id,actor_id,reason) values(p_command_id,p_report_id,uid,p_reason);
 -- Escalation is orthogonal to awaiting information; neither answers a request
 -- nor extends a deadline. The existing staff hint refreshes authorized records.
 update public.admin_report_triage set updated_at=clock_timestamp() where report_id=p_report_id;
 insert into public.admin_audit_log(actor_id,actor_role,action,entity_type,entity_id,request_id,reason,metadata)
 values(uid,public.admin_current_operator_role(),'report.workflow_escalated','report',p_report_id::text,
  p_command_id::text,p_reason,jsonb_build_object('escalationId',p_command_id));
 return jsonb_build_object('request_id',p_command_id,'report_id',p_report_id,'replayed',false);
end$$;
revoke all on function public.admin_escalate_report_workflow_v1(uuid,uuid,text)
 from public,anon,authenticated,service_role,doji_employee,doji_business,doji_employee_application,doji_staging_development;
grant execute on function public.admin_escalate_report_workflow_v1(uuid,uuid,text) to doji_employee;
commit;
