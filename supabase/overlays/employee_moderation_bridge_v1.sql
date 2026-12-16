-- Additive employee-only bridge. Existing commands own permissions, atomic
-- writes, receipts, history and events. Admission remains disabled on install.
begin;
set local lock_timeout='2s';
set local statement_timeout='8s';
create table portal_identity_private.employee_moderation_settings (
 singleton boolean primary key check(singleton), enabled boolean not null default false
);
insert into portal_identity_private.employee_moderation_settings values(true,false);
alter table portal_identity_private.employee_moderation_settings enable row level security;
revoke all on portal_identity_private.employee_moderation_settings
 from public,anon,authenticated,doji_employee,doji_business,service_role,doji_employee_application;

create function portal_identity_private.employee_moderation_rpc_v1(
 p_issuer text,p_audience text,p_subject text,p_session text,p_mfa boolean,p_name text,p_args jsonb
) returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid; fields text[]; result jsonb;
 prior_claims text:=coalesce(current_setting('request.jwt.claims',true),'');
 prior_claim text:=coalesce(current_setting('request.jwt.claim',true),'');
 prior_sub text:=coalesce(current_setting('request.jwt.claim.sub',true),'');
 prior_role text:=coalesce(current_setting('request.jwt.claim.role',true),'');
 prior_email text:=coalesce(current_setting('request.jwt.claim.email',true),'');
begin
 if p_args is null or jsonb_typeof(p_args)<>'object' or octet_length(p_args::text)>16000 then
  raise exception using errcode='22023',message='Invalid employee request';end if;
 fields:=case p_name
  when 'admin_moderation_overview_v2' then array['p_queue']
  when 'admin_moderation_queue_v2' then array['p_query']
  when 'admin_report_conversation_v1' then array['p_report_id','p_before_at','p_before_id','p_limit']
  when 'admin_report_user_history_v2' then array['p_report_id','p_kind','p_before_at','p_before_id','p_limit']
  when 'admin_report_assignment_v1' then array['p_report_id','p_after']
  when 'admin_assign_report_v1' then array['p_report_id','p_command_id','p_target','p_expected_owner','p_expected_updated_at','p_reason']
  when 'admin_request_report_information_v1' then array['p_report_id','p_request_id','p_question','p_follow_up']
  when 'admin_escalate_report_workflow_v1' then array['p_report_id','p_command_id','p_reason']
  when 'admin_moderation_assignment_v2' then array['p_kind','p_id','p_after']
  when 'admin_assign_moderation_v2' then array['p_kind','p_id','p_revision','p_source_version','p_target','p_request_id','p_reason']
  when 'admin_moderation_assignment_history_v2' then array['p_kind','p_id','p_before']
  when 'admin_safety_assignment_v1' then array['p_id','p_after']
  when 'get_admin_safety_conversation_v1' then array['p_id']
  when 'get_admin_idea_review_v1' then array['p_kind','p_id']
  else null end;
 if fields is null then raise exception using errcode='42501',message='Employee operation not allowed';end if;
 if (select count(*) from jsonb_object_keys(p_args))<>cardinality(fields) or not p_args ?& fields then
  raise exception using errcode='22023',message='Invalid employee arguments';end if;
 uid:=portal_identity_private.employee_actor_v1(p_issuer,p_audience,p_subject,p_session,p_mfa);
 perform 1 from portal_identity_private.employee_moderation_settings where singleton and enabled for share;
 if not found then raise exception using errcode='55000',message='Moderation workflow is not enabled';end if;
 perform set_config('request.jwt.claim','',true);
 perform set_config('request.jwt.claim.sub','',true);
 perform set_config('request.jwt.claim.role','',true);
 perform set_config('request.jwt.claim.email','',true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',uid,'role','doji_employee','aal','aal2')::text,true);
 if not public.admin_user_has_permission('portal.session') then
  raise exception using errcode='42501',message='Portal permission required';end if;
 case p_name
  when 'admin_moderation_overview_v2' then
   result:=public.admin_moderation_overview_v2(p_args->>'p_queue');
  when 'admin_moderation_queue_v2' then
   result:=public.admin_moderation_queue_v2(p_args->'p_query');
  when 'admin_report_conversation_v1' then
   result:=public.admin_report_conversation_v1((p_args->>'p_report_id')::uuid,(p_args->>'p_before_at')::timestamptz,(p_args->>'p_before_id')::uuid,(p_args->>'p_limit')::integer);
  when 'admin_report_user_history_v2' then
   result:=public.admin_report_user_history_v2((p_args->>'p_report_id')::uuid,p_args->>'p_kind',(p_args->>'p_before_at')::timestamptz,(p_args->>'p_before_id')::uuid,(p_args->>'p_limit')::integer);
  when 'admin_report_assignment_v1' then
   result:=public.admin_report_assignment_v1((p_args->>'p_report_id')::uuid,(p_args->>'p_after')::uuid);
  when 'admin_assign_report_v1' then
   result:=public.admin_assign_report_v1((p_args->>'p_report_id')::uuid,(p_args->>'p_command_id')::uuid,(p_args->>'p_target')::uuid,(p_args->>'p_expected_owner')::uuid,(p_args->>'p_expected_updated_at')::timestamptz,p_args->>'p_reason');
  when 'admin_request_report_information_v1' then
   result:=public.admin_request_report_information_v1((p_args->>'p_report_id')::uuid,(p_args->>'p_request_id')::uuid,p_args->>'p_question',(p_args->>'p_follow_up')::date);
  when 'admin_escalate_report_workflow_v1' then
   result:=public.admin_escalate_report_workflow_v1((p_args->>'p_report_id')::uuid,(p_args->>'p_command_id')::uuid,p_args->>'p_reason');
  when 'admin_moderation_assignment_v2' then
   result:=public.admin_moderation_assignment_v2(p_args->>'p_kind',(p_args->>'p_id')::uuid,(p_args->>'p_after')::uuid);
  when 'admin_assign_moderation_v2' then
   result:=public.admin_assign_moderation_v2(p_args->>'p_kind',(p_args->>'p_id')::uuid,(p_args->>'p_revision')::bigint,p_args->>'p_source_version',(p_args->>'p_target')::uuid,(p_args->>'p_request_id')::uuid,p_args->>'p_reason');
  when 'admin_moderation_assignment_history_v2' then
   result:=public.admin_moderation_assignment_history_v2(p_args->>'p_kind',(p_args->>'p_id')::uuid,(p_args->>'p_before')::bigint);
  when 'admin_safety_assignment_v1' then
   result:=public.admin_safety_assignment_v1((p_args->>'p_id')::uuid,(p_args->>'p_after')::uuid);
  when 'get_admin_safety_conversation_v1' then
   result:=public.get_admin_safety_conversation_v1((p_args->>'p_id')::uuid);
  when 'get_admin_idea_review_v1' then
   result:=public.get_admin_idea_review_v1(p_args->>'p_kind',(p_args->>'p_id')::uuid);
 end case;
 perform set_config('request.jwt.claims',prior_claims,true);
 perform set_config('request.jwt.claim',prior_claim,true);
 perform set_config('request.jwt.claim.sub',prior_sub,true);
 perform set_config('request.jwt.claim.role',prior_role,true);
 perform set_config('request.jwt.claim.email',prior_email,true);
 return result;
exception when others then
 perform set_config('request.jwt.claims',prior_claims,true);
 perform set_config('request.jwt.claim',prior_claim,true);
 perform set_config('request.jwt.claim.sub',prior_sub,true);
 perform set_config('request.jwt.claim.role',prior_role,true);
 perform set_config('request.jwt.claim.email',prior_email,true);
 raise;
end$$;
revoke all on function portal_identity_private.employee_moderation_rpc_v1(text,text,text,text,boolean,text,jsonb)
 from public,anon,authenticated,doji_employee,doji_business,service_role,doji_identity_resolver,doji_employee_application;
grant execute on function portal_identity_private.employee_moderation_rpc_v1(text,text,text,text,boolean,text,jsonb)
 to doji_employee_application;
commit;
