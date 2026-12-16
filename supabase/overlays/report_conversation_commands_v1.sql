-- Apply after report_conversation_v1. The independent feature gate remains off.
begin;
set local lock_timeout='2s';
set local statement_timeout='15s';
create function public.admin_request_report_information_v1(p_report_id uuid,p_request_id uuid,
 p_question text,p_follow_up date default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare uid uuid; r public.reports%rowtype; q report_conversation_private.requests%rowtype;begin
 uid:=report_conversation_private.require_staff(p_report_id,true);
 if p_request_id is null or p_question is null or p_question<>btrim(p_question) or
  char_length(p_question) not between 10 and 1000 or
  (p_follow_up is not null and p_follow_up not between date '1900-01-01' and date '2099-12-31') then
  raise exception using errcode='22023',message='Invalid information request';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_report_id::text,0));
 select * into r from public.reports where id=p_report_id for update;
 select * into q from report_conversation_private.requests where id=p_request_id;
 if found then
  if q.report_id<>p_report_id or q.requested_by<>uid or q.question<>p_question or q.follow_up is distinct from p_follow_up then
   raise exception using errcode='22023',message='Request key already used';end if;
  return jsonb_build_object('request_id',q.id,'report_id',q.report_id,'replayed',true);
 end if;
 if r.status<>'pending' or r.reporter_id is null or not exists(select 1 from public.profiles where id=r.reporter_id) or
  not exists(select 1 from public.admin_report_triage where report_id=p_report_id and assigned_to=uid) or
  exists(select 1 from report_conversation_private.requests where report_id=p_report_id and responded_at is null) then
  raise exception using errcode='55000',message='Report cannot request information';end if;
 insert into report_conversation_private.requests(id,report_id,requested_by,question,follow_up)
 values(p_request_id,p_report_id,uid,p_question,p_follow_up);
 insert into public.admin_audit_log(actor_id,actor_role,action,entity_type,entity_id,request_id,metadata)
 values(uid,public.admin_current_operator_role(),'report.information_requested','report',p_report_id::text,
  p_request_id::text,jsonb_build_object('requestId',p_request_id,'followUp',p_follow_up));
 perform report_conversation_private.emit(p_report_id,p_request_id);
 return jsonb_build_object('request_id',p_request_id,'report_id',p_report_id,'replayed',false);
end$$;

create function public.member_reply_report_information_v1(p_request_id uuid,p_response text,p_command_id text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid; report_id uuid; q report_conversation_private.requests%rowtype;begin
 uid:=report_conversation_private.require_member();
 if p_request_id is null or p_command_id is null or char_length(p_command_id) not between 16 and 160 or p_response is null or p_response<>btrim(p_response) or
  char_length(p_response) not between 1 and 2000 then
  raise exception using errcode='22023',message='Invalid response';end if;
 select r.id into report_id from report_conversation_private.requests incoming join public.reports r on r.id=incoming.report_id
 where incoming.id=p_request_id and r.reporter_id=uid;
 if report_id is null then raise exception using errcode='42501',message='Request unavailable';end if;
 perform pg_advisory_xact_lock(hashtextextended(report_id::text,0));
 perform 1 from public.reports where id=report_id and reporter_id=uid for update;
 if not found then raise exception using errcode='42501',message='Request unavailable';end if;
 select * into q from report_conversation_private.requests where id=p_request_id for update;
 if q.responded_at is not null then
  if q.response_key<>p_command_id or q.response<>p_response then
   raise exception using errcode='55000',message='This request already has a response';end if;
  return jsonb_build_object('request_id',q.id,'report_id',q.report_id,'replayed',true);
 end if;
 if not exists(select 1 from public.reports where id=report_id and status='pending') then
  raise exception using errcode='55000',message='Report is closed';end if;
 update report_conversation_private.requests set response=p_response,responded_at=clock_timestamp(),response_key=p_command_id
 where id=p_request_id;
 -- The paired request/response is durable record history. No internal staff actor
 -- is forged for a member reply; ordinary pending+assigned work becomes ready again.
 perform report_conversation_private.emit(report_id,p_request_id);
 return jsonb_build_object('request_id',q.id,'report_id',q.report_id,'replayed',false);
end$$;

create function report_conversation_private.guard_waiting() returns trigger
language plpgsql security definer set search_path='' as $$declare v_report_id uuid;begin
 if not exists(select 1 from report_conversation_private.settings where singleton and enabled) then return new;end if;
 v_report_id:=(to_jsonb(new)->>case when tg_table_name='reports' then 'id' else 'report_id' end)::uuid;
 perform pg_advisory_xact_lock(hashtextextended(v_report_id::text,0));
 if not exists(select 1 from report_conversation_private.requests where report_id=v_report_id and responded_at is null) then return new;end if;
 if tg_table_name='reports' then
  if new.status<>old.status then raise exception using errcode='55000',message='Awaiting reporter information';end if;
 elsif tg_table_name='admin_report_triage' then
  if new.assigned_to is null then
   -- Legacy quarantine clears assignment. Retain accountability during this
   -- explicit safety action; ordinary release still cannot drop the owner.
   if old.assigned_to is not null and old.queue<>'restricted_safety' and new.queue='restricted_safety'
    and char_length(btrim(new.restricted_reason))>=10 and public.admin_user_has_permission('moderation.write') then
    new.assigned_to:=old.assigned_to;new.assigned_at:=old.assigned_at;
   else raise exception using errcode='55000',message='Waiting report must retain an owner';end if;
  end if;
 elsif new.action<>'quarantine' or char_length(btrim(new.rationale))<10 or
  not public.admin_user_has_permission('moderation.write') then
  raise exception using errcode='55000',message='Only documented urgent escalation is available while waiting';
 end if;
 return new;
end$$;
create trigger report_information_waiting_state before update of status on public.reports
 for each row execute function report_conversation_private.guard_waiting();
create trigger report_information_waiting_owner before update of assigned_to on public.admin_report_triage
 for each row execute function report_conversation_private.guard_waiting();
create trigger report_information_waiting_decision before insert on public.moderation_decisions
 for each row execute function report_conversation_private.guard_waiting();

revoke all on function report_conversation_private.guard_waiting() from public,anon,authenticated,service_role,
 doji_employee,doji_business,doji_employee_application,doji_staging_development;
revoke all on function public.admin_request_report_information_v1(uuid,uuid,text,date),
 public.member_reply_report_information_v1(uuid,text,text) from public,anon,authenticated,service_role,
 doji_employee,doji_business,doji_employee_application,doji_staging_development;
grant execute on function public.admin_request_report_information_v1(uuid,uuid,text,date) to doji_employee;
grant execute on function public.member_reply_report_information_v1(uuid,text,text) to authenticated;
commit;
