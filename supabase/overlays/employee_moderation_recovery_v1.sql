-- Prepared employee-only recovery journal. Disabled; no member/public RPC changes.
begin;
set local lock_timeout='2s';
set local statement_timeout='8s';
create table portal_identity_private.moderation_recovery_settings (
 singleton boolean primary key check(singleton), enabled boolean not null default false
);
insert into portal_identity_private.moderation_recovery_settings values(true,false);
create table portal_identity_private.moderation_recovery_intents (
 actor_id uuid not null, issuer text not null, audience text not null,
 request_id uuid not null, kind text not null check(kind in ('report','appeal','removal','suggestion')),
 case_id uuid not null, command_name text not null, args jsonb not null,
 state text not null default 'prepared' check(state in ('prepared','confirmed','rejected','cancelled')),
 receipt jsonb, rejection text, created_at timestamptz not null default clock_timestamp(),
 finished_at timestamptz, acknowledged_at timestamptz,
 primary key(actor_id,issuer,audience,request_id),
 check(octet_length(args::text)<=16000)
);
create unique index moderation_recovery_unacknowledged on portal_identity_private.moderation_recovery_intents
 (actor_id,issuer,audience,kind,case_id) where acknowledged_at is null;
alter table portal_identity_private.moderation_recovery_settings enable row level security;
alter table portal_identity_private.moderation_recovery_intents enable row level security;
revoke all on portal_identity_private.moderation_recovery_settings,portal_identity_private.moderation_recovery_intents
 from public,anon,authenticated,service_role,doji_employee,doji_business,doji_employee_application;

create function portal_identity_private.employee_moderation_recovery_v1(
 p_issuer text,p_audience text,p_subject text,p_session text,p_mfa boolean,
 p_action text,p_kind text,p_id uuid,p_request_id uuid,p_name text,p_args jsonb
) returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid; item portal_identity_private.moderation_recovery_intents%rowtype;
 read_name text; read_args jsonb; fields text[]; target_field text; key_field text;
 authorized jsonb; result jsonb; failure text; current_owner uuid;
begin
 uid:=portal_identity_private.employee_actor_v1(p_issuer,p_audience,p_subject,p_session,p_mfa);
 perform 1 from portal_identity_private.moderation_recovery_settings where singleton and enabled for share;
 if not found then raise exception using errcode='55000',message='Recovery unavailable';end if;
 if p_id is null or p_action is null or p_action not in ('prepare','read','execute','acknowledge','cancel')
  or p_kind is null or p_kind not in ('report','appeal','removal','suggestion') then
  raise exception using errcode='22023',message='Invalid recovery request';end if;
 -- Fresh exact-resource authorization precedes journal access, including receipts.
 read_name:=case p_kind when 'report' then 'get_admin_report_case_v3'
  when 'appeal' then 'get_admin_appeal_case_v1' when 'removal' then 'get_admin_safety_removal_v1'
  else 'get_admin_editorial_item_v1' end;
 read_args:=case p_kind when 'report' then jsonb_build_object('p_report_id',p_id)
  when 'appeal' then jsonb_build_object('p_appeal_id',p_id)
  when 'removal' then jsonb_build_object('p_id',p_id)
  else jsonb_build_object('p_kind','suggestions','p_id',p_id) end;
 authorized:=portal_identity_private.employee_rpc_v1(p_issuer,p_audience,p_subject,p_session,p_mfa,read_name,read_args);
 if authorized is null or authorized='null'::jsonb then
  raise exception using errcode='42501',message='Record unavailable';end if;
 -- Serialize one actor/resource, never the shared member tables globally.
 perform pg_advisory_xact_lock(hashtextextended(jsonb_build_array('moderation-recovery',uid,p_issuer,p_audience,p_kind,p_id)::text,0));
 if p_action='read' then
  if p_request_id is not null or p_name is not null or p_args is not null then
   raise exception using errcode='22023',message='Invalid recovery read';end if;
  select * into item from portal_identity_private.moderation_recovery_intents
   where actor_id=uid and issuer=p_issuer and audience=p_audience and kind=p_kind and case_id=p_id and acknowledged_at is null;
  if not found then return jsonb_build_object('intent',null);end if;
 else
  if p_request_id is null then raise exception using errcode='22023',message='Recovery key required';end if;
  if p_action='prepare' then
   if p_args is null or jsonb_typeof(p_args)<>'object' or octet_length(p_args::text)>16000 then
    raise exception using errcode='22023',message='Invalid recovery payload';end if;
   fields:=case p_name
    when 'admin_decide_report_v3' then array['p_report_id','p_action','p_policy_code','p_severity','p_reason','p_user_notice','p_account_action','p_restriction_days','p_idempotency_key']
    when 'admin_review_moderation_appeal' then array['p_appeal_id','p_outcome','p_reason','p_idempotency_key']
    when 'admin_safety_removal_command_v1' then array['p_id','p_revision','p_command_id','p_input']
    when 'admin_editorial_command_v1' then array['p_kind','p_action','p_id','p_version','p_input','p_reason','p_idempotency_key']
    else null end;
   if fields is null or not p_args ?& fields or (select count(*) from jsonb_object_keys(p_args))<>cardinality(fields) then
    raise exception using errcode='22023',message='Unsupported recovery command';end if;
   if p_name is distinct from (case p_kind when 'report' then 'admin_decide_report_v3'
    when 'appeal' then 'admin_review_moderation_appeal' when 'removal' then 'admin_safety_removal_command_v1'
    else 'admin_editorial_command_v1' end) then
    raise exception using errcode='22023',message='Command does not match record';end if;
   target_field:=case p_kind when 'report' then 'p_report_id' when 'appeal' then 'p_appeal_id' else 'p_id' end;
   key_field:=case p_kind when 'removal' then 'p_command_id' else 'p_idempotency_key' end;
   if jsonb_typeof(p_args->target_field) is distinct from 'string' or (p_args->>target_field)::uuid is distinct from p_id
    or jsonb_typeof(p_args->key_field) is distinct from 'string' or p_args->>key_field is distinct from p_request_id::text
    or (p_kind='suggestion' and (p_args->>'p_kind' is distinct from 'suggestions'
      or coalesce(p_args->>'p_action','') not in ('approved','rejected'))) then
    raise exception using errcode='22023',message='Recovery identity mismatch';end if;
   select * into item from portal_identity_private.moderation_recovery_intents
    where actor_id=uid and issuer=p_issuer and audience=p_audience and request_id=p_request_id for update;
   if found then
    if item.kind<>p_kind or item.case_id<>p_id or item.command_name<>p_name or item.args<>p_args then
     raise exception using errcode='PT409',message='Recovery intent is immutable';end if;
   else
    if exists(select 1 from portal_identity_private.moderation_recovery_intents
     where actor_id=uid and issuer=p_issuer and audience=p_audience and kind=p_kind and case_id=p_id and acknowledged_at is null) then
     raise exception using errcode='PT409',message='Resolve the existing recovery intent';end if;
    insert into portal_identity_private.moderation_recovery_intents(actor_id,issuer,audience,request_id,kind,case_id,command_name,args)
     values(uid,p_issuer,p_audience,p_request_id,p_kind,p_id,p_name,p_args) returning * into item;
   end if;
  else
   if p_name is not null or p_args is not null then
    raise exception using errcode='22023',message='Stored intent required';end if;
   select * into item from portal_identity_private.moderation_recovery_intents
    where actor_id=uid and issuer=p_issuer and audience=p_audience and request_id=p_request_id
     and kind=p_kind and case_id=p_id for update;
   if not found then raise exception using errcode='42501',message='Recovery intent unavailable';end if;
   if p_action='execute' and item.state='prepared' then
    -- The existing command and receipt commit in the same transaction as this
    -- result. Cancellation/unknown errors roll both back, retaining prepared intent.
    begin
     if p_kind in ('report','appeal') then
      -- Match the existing decision lock order before checking ownership. A saved
      -- confirmed receipt above never reexecutes, even after reassignment.
      perform pg_advisory_xact_lock(hashtextextended('moderation-command:'||uid::text||':'||p_request_id::text,0));
      perform pg_advisory_xact_lock(hashtextextended(p_id::text,0));
      if p_kind='report' then
       perform 1 from public.reports where id=p_id for update;
       select assigned_to into current_owner from public.admin_report_triage where report_id=p_id for update;
      else
       perform 1 from public.moderation_appeals where id=p_id for update;
       select assigned_to into current_owner from staff_workflow_private.ownership where kind='appeal' and case_id=p_id for update;
      end if;
      if current_owner is distinct from uid then
       raise exception using errcode='42501',message='The assigned reviewer must decide this record';
      end if;
     end if;
     result:=portal_identity_private.employee_rpc_v1(p_issuer,p_audience,p_subject,p_session,p_mfa,item.command_name,item.args);
     if result is null or result='null'::jsonb then
      raise exception using errcode='XX000',message='Command receipt unavailable';end if;
     update portal_identity_private.moderation_recovery_intents set state='confirmed',receipt=result,finished_at=clock_timestamp()
      where actor_id=uid and issuer=p_issuer and audience=p_audience and request_id=p_request_id returning * into item;
    exception when sqlstate '22023' or sqlstate '22P02' or sqlstate '42501' or sqlstate 'PT409' or sqlstate '55000' then
     failure:=sqlstate;
     update portal_identity_private.moderation_recovery_intents set state='rejected',rejection=failure,finished_at=clock_timestamp()
      where actor_id=uid and issuer=p_issuer and audience=p_audience and request_id=p_request_id returning * into item;
    end;
   elsif p_action='cancel' then
    if item.state<>'prepared' then raise exception using errcode='PT409',message='Decision already settled';end if;
    update portal_identity_private.moderation_recovery_intents set state='cancelled',finished_at=clock_timestamp(),acknowledged_at=clock_timestamp()
     where actor_id=uid and issuer=p_issuer and audience=p_audience and request_id=p_request_id returning * into item;
   elsif p_action='acknowledge' then
    if item.state='prepared' then raise exception using errcode='PT409',message='Decision remains unresolved';end if;
    update portal_identity_private.moderation_recovery_intents set acknowledged_at=coalesce(acknowledged_at,clock_timestamp())
     where actor_id=uid and issuer=p_issuer and audience=p_audience and request_id=p_request_id returning * into item;
   end if;
  end if;
 end if;
 return jsonb_build_object('intent',jsonb_build_object('request_id',item.request_id,'kind',item.kind,'case_id',item.case_id,
  'command_name',item.command_name,'args',item.args,'state',item.state,'receipt',item.receipt,'rejection',item.rejection,
  'created_at',item.created_at,'finished_at',item.finished_at,'acknowledged_at',item.acknowledged_at));
end$$;
revoke all on function portal_identity_private.employee_moderation_recovery_v1(text,text,text,text,boolean,text,text,uuid,uuid,text,jsonb)
 from public,anon,authenticated,service_role,doji_employee,doji_business,doji_identity_resolver,doji_employee_application;
grant execute on function portal_identity_private.employee_moderation_recovery_v1(text,text,text,text,boolean,text,text,uuid,uuid,text,jsonb)
 to doji_employee_application;
commit;
