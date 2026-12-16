-- Additive Staging candidate. Enable only after isolated and hosted qualification.
-- Existing member authentication, report reads and enforcement RPCs are unchanged.
begin;
set local lock_timeout='2s';
set local statement_timeout='15s';
create schema report_ownership_private;
revoke all on schema report_ownership_private from public,anon,authenticated,service_role,
 doji_employee,doji_business,doji_employee_application,doji_staging_development;
create table report_ownership_private.settings (
 singleton boolean primary key check(singleton), enabled boolean not null default false
);
insert into report_ownership_private.settings values(true,false);
create table report_ownership_private.receipts (
 actor_id uuid not null, command_id uuid not null, fingerprint text not null,
 result jsonb not null, primary key(actor_id,command_id)
);
alter table report_ownership_private.settings enable row level security;
alter table report_ownership_private.receipts enable row level security;
revoke all on all tables in schema report_ownership_private from public,anon,authenticated,service_role,
 doji_employee,doji_business,doji_employee_application,doji_staging_development;

create function report_ownership_private.require_enabled() returns void
language plpgsql security definer set search_path='' as $$begin
 perform 1 from report_ownership_private.settings where singleton and enabled for share;
 if not found then raise exception using errcode='42501',message='Report assignment unavailable';end if;
end$$;

-- Matches the existing employee moderation.read/write and legal.read role map.
-- Assignment is not an identity/access grant; inactive or revoked principals fail closed.
create function report_ownership_private.eligible(p_employee uuid,p_restricted boolean)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.admin_employees e
 join portal_identity_private.principals p on p.id=e.id and p.realm='employee' and p.state='active'
 join portal_identity_private.staff_actors a on a.id=e.id and a.employee_principal_id=e.id and a.legacy_auth_id is null
 where e.id=p_employee and e.status='active'
 and exists(select 1 from portal_identity_private.identities i where i.principal_id=e.id and i.realm='employee' and not i.revoked)
 and ('super_admin'=any(e.roles) or (e.roles&&array['operations','moderator']
  and (not p_restricted or e.roles&&array['operations','legal_reviewer']))))
$$;

create function report_ownership_private.guard_owner() returns trigger
language plpgsql security definer set search_path='' as $$begin
 if not exists(select 1 from report_ownership_private.settings where singleton and enabled) then return new;end if;
 if old.assigned_to is not null and new.assigned_to is null then
  -- The existing atomic quarantine command clears ownership. Preserve the same
  -- eligible owner instead; never grant restricted access as a side effect.
  if old.queue<>'restricted_safety' and new.queue='restricted_safety'
   and char_length(btrim(new.restricted_reason))>=10 and public.admin_user_has_permission('moderation.write') then
   new.assigned_to:=old.assigned_to;new.assigned_at:=old.assigned_at;
  else raise exception using errcode='55000',message='Reassign this report instead of removing its owner';end if;
 end if;
 if new.queue='restricted_safety' and old.queue is distinct from new.queue and
  (new.assigned_to is null or not report_ownership_private.eligible(new.assigned_to,true)) then
  raise exception using errcode='55000',message='Assign an eligible restricted reviewer before quarantine';end if;
 if new.assigned_to is distinct from old.assigned_to and new.assigned_to is not null and
  not report_ownership_private.eligible(new.assigned_to,new.queue='restricted_safety') then
  raise exception using errcode='42501',message='Employee cannot own this report';end if;
 return new;
end$$;
create trigger report_assignment_integrity before update of assigned_to,queue on public.admin_report_triage
 for each row execute function report_ownership_private.guard_owner();

create function public.admin_assign_report_v1(p_report_id uuid,p_command_id uuid,p_target uuid,
 p_expected_owner uuid,p_expected_updated_at timestamptz,p_reason text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid; r public.reports%rowtype; t public.admin_report_triage%rowtype;
 receipt report_ownership_private.receipts%rowtype; fingerprint text; result jsonb;
begin
 perform report_ownership_private.require_enabled();
 actor:=report_conversation_private.require_staff(p_report_id,true);
 if p_command_id is null or p_target is null or p_reason is null or p_reason<>btrim(p_reason)
  or char_length(p_reason) not between 10 and 1000 then
  raise exception using errcode='22023',message='Choose an employee and enter an assignment reason';end if;
 fingerprint:=encode(sha256(convert_to(jsonb_build_array(p_report_id,p_target,p_expected_owner,p_expected_updated_at,p_reason)::text,'UTF8')),'hex');
 perform pg_advisory_xact_lock(hashtextextended('report-assignment:'||actor||':'||p_command_id,0));
 perform pg_advisory_xact_lock(hashtextextended(p_report_id::text,0));
 select * into r from public.reports where id=p_report_id for update;
 -- Recheck queue authority after any concurrent quarantine has committed.
 perform report_conversation_private.require_staff(p_report_id,true);
 select * into receipt from report_ownership_private.receipts where actor_id=actor and command_id=p_command_id;
 if found then
  if receipt.fingerprint<>fingerprint then raise exception using errcode='22023',message='Assignment key already used';end if;
  return receipt.result||jsonb_build_object('replayed',true);
 end if;
 if r.status<>'pending' then raise exception using errcode='55000',message='Report is closed';end if;
 select * into t from public.admin_report_triage where report_id=p_report_id for update;
 if t.assigned_to is distinct from p_expected_owner or t.updated_at is distinct from p_expected_updated_at then
  raise exception using errcode='PT409',message='Report changed; refresh before assigning';end if;
 if not public.admin_user_has_permission('admin.manage') and
  not (t.assigned_to is not distinct from actor or (t.assigned_to is null and p_target=actor)) then
  raise exception using errcode='42501',message='Only the owner or an administrator may reassign this report';end if;
 if t.assigned_to=p_target then raise exception using errcode='PT409',message='Assignment is already current';end if;
 -- Lock authorization rows against revocation for the duration of this command.
 perform 1 from public.admin_employees where id=p_target for share;
 perform 1 from portal_identity_private.principals where id=p_target for share;
 perform 1 from portal_identity_private.identities where principal_id=p_target and realm='employee' order by subject for share;
 if not report_ownership_private.eligible(p_target,coalesce(t.queue,'moderation')='restricted_safety') then
  raise exception using errcode='42501',message='Employee cannot own this report';end if;
 insert into public.admin_report_triage(report_id,assigned_to,assigned_at)
 values(p_report_id,p_target,clock_timestamp()) on conflict(report_id) do update
 set assigned_to=excluded.assigned_to,assigned_at=excluded.assigned_at,updated_at=clock_timestamp();
 insert into public.admin_audit_log(actor_id,actor_role,action,entity_type,entity_id,request_id,reason,metadata)
 values(actor,public.admin_current_operator_role(),case when t.assigned_to is null then 'report.assigned' else 'report.reassigned' end,
  'report',p_report_id::text,p_command_id::text,p_reason,
  jsonb_build_object('priorOwner',t.assigned_to,'nextOwner',p_target));
 result:=jsonb_build_object('request_id',p_command_id,'report_id',p_report_id,'assigned_to',p_target,'replayed',false);
 insert into report_ownership_private.receipts values(actor,p_command_id,fingerprint,result);
 return result;
end$$;

create function public.admin_report_assignment_v1(p_report_id uuid,p_after uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid; t public.admin_report_triage%rowtype; candidates jsonb;begin
 perform report_ownership_private.require_enabled();
 actor:=report_conversation_private.require_staff(p_report_id,false);
 select * into t from public.admin_report_triage where report_id=p_report_id;
 select coalesce(jsonb_agg(jsonb_build_object('id',e.id,'label',coalesce(nullif(e.display_name,''),'Employee')) order by e.id),'[]') into candidates
 from(select e.id,e.display_name from public.admin_employees e where
  (p_after is null or e.id>p_after) and report_ownership_private.eligible(e.id,coalesce(t.queue,'moderation')='restricted_safety')
  and (public.admin_user_has_permission('admin.manage') or t.assigned_to=actor or (t.assigned_to is null and e.id=actor))
  order by e.id limit 51) e;
 return jsonb_build_object('report_id',p_report_id,'assigned_to',t.assigned_to,'updated_at',t.updated_at,'items',candidates,
  'can_assign',public.admin_user_has_permission('moderation.write') and
   exists(select 1 from public.reports where id=p_report_id and status='pending') and
   (public.admin_user_has_permission('admin.manage') or t.assigned_to=actor or t.assigned_to is null));
end$$;

revoke all on all functions in schema report_ownership_private from public,anon,authenticated,service_role,
 doji_employee,doji_business,doji_employee_application,doji_staging_development;
revoke all on function public.admin_assign_report_v1(uuid,uuid,uuid,uuid,timestamptz,text),
 public.admin_report_assignment_v1(uuid,uuid) from public,anon,authenticated,service_role,
 doji_employee,doji_business,doji_employee_application,doji_staging_development;
grant execute on function public.admin_assign_report_v1(uuid,uuid,uuid,uuid,timestamptz,text),
 public.admin_report_assignment_v1(uuid,uuid) to doji_employee;
commit;
