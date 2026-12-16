-- Portal-only removal workflow. Install separately; initially disabled.
begin;
set local lock_timeout='2s';
set local statement_timeout='15s';
create schema safety_ownership_private;
revoke all on schema safety_ownership_private from public,anon,authenticated,service_role,doji_employee;
create table safety_ownership_private.settings(singleton boolean primary key check(singleton),enabled boolean not null);
insert into safety_ownership_private.settings values(true,false);
create table safety_ownership_private.rollback(signature text primary key,definition text not null,installed_hash text not null);
alter table safety_ownership_private.settings enable row level security;
alter table safety_ownership_private.rollback enable row level security;
revoke all on all tables in schema safety_ownership_private from public,anon,authenticated,service_role,doji_employee;
alter table public.safety_removal_cases add column workflow_escalated_at timestamptz;
alter table public.safety_removal_history add column prior_owner uuid, add column next_owner uuid;

create function safety_ownership_private.eligible(employee uuid,restricted boolean) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.admin_employees e
 join portal_identity_private.principals p on p.id=e.id and p.realm='employee' and p.state='active'
 join portal_identity_private.staff_actors a on a.id=e.id and a.employee_principal_id=e.id and a.legacy_auth_id is null
 where e.id=employee and e.status='active'
 and exists(select 1 from portal_identity_private.identities i where i.principal_id=e.id and i.realm='employee' and not i.revoked)
 and ('super_admin'=any(e.roles) or (e.roles&&array['operations','moderator']
 and (not restricted or e.roles&&array['operations','legal_reviewer']))))
$$;

create function safety_ownership_private.command(p_id uuid,p_revision bigint,p_command_id uuid,p_input jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare c public.safety_removal_cases%rowtype; r public.safety_removal_receipts%rowtype;
 actor uuid:=auth.uid(); action text:=p_input->>'action'; target uuid; note text:=p_input->>'note'; f text; result jsonb;
begin
 perform 1 from safety_ownership_private.settings where singleton and enabled for share;
 if not found then raise exception using errcode='42501',message='Removal workflow unavailable';end if;
 perform public.safety_removal_authorize_v1(true,p_id);
 if p_id is null or p_revision is null or p_revision<1 or p_command_id is null
 or jsonb_typeof(p_input) is distinct from 'object' or pg_column_size(p_input)>6000
 or action is null or action not in ('assign','escalate')
 or p_input-array['action','note','target']<>'{}'::jsonb
 or jsonb_typeof(p_input->'note') is distinct from 'string'
 or note<>btrim(note) or char_length(note) not between 10 and 2000 then
  raise exception using errcode='22023',message='Choose an action and enter a reason';end if;
 if action='assign' then
  if jsonb_typeof(p_input->'target') is distinct from 'string' then
   raise exception using errcode='22023',message='Choose an eligible reviewer';end if;
  target:=(p_input->>'target')::uuid;
 elsif p_input ? 'target' then raise exception using errcode='22023',message='Escalation retains the owner';end if;
 f:=encode(extensions.digest(jsonb_build_array(p_id,p_revision,p_input)::text,'sha256'),'hex');
 perform pg_advisory_xact_lock(hashtextextended('safety-command:'||actor::text||p_command_id::text,0));
 select * into r from public.safety_removal_receipts where actor_id=actor and command_id=p_command_id;
 if found then
  if r.fingerprint<>f then raise exception using errcode='22023',message='Key belongs to a different command';end if;
  return r.result;
 end if;
 select * into c from public.safety_removal_cases where id=p_id for update;
 perform public.safety_removal_authorize_v1(true,p_id);
 if c.revision<>p_revision then raise exception using errcode='40001',message='Case changed; refresh before continuing';end if;
 if c.closed_at is not null then raise exception using errcode='22023',message='This request is closed';end if;
 if action='assign' then
  if not public.admin_user_has_permission('admin.manage') and
   not (c.assigned_to is not distinct from actor or (c.assigned_to is null and target=actor)) then
   raise exception using errcode='42501',message='Only the owner or administrator may reassign';end if;
  if c.assigned_to=target then raise exception using errcode='40001',message='Assignment is already current';end if;
  perform 1 from public.admin_employees where id=target for share;
  perform 1 from portal_identity_private.principals where id=target for share;
  perform 1 from portal_identity_private.identities where principal_id=target and realm='employee' order by subject for share;
  if not safety_ownership_private.eligible(target,c.queue='restricted_safety') then
   raise exception using errcode='42501',message='Employee cannot own this request';end if;
 else
  if c.assigned_to is distinct from actor then raise exception using errcode='42501',message='The assigned reviewer must escalate';end if;
  if c.workflow_escalated_at is not null then raise exception using errcode='40001',message='Request is already escalated';end if;
 end if;
 -- Workflow attention does not change queue/access, waiting state, evidence or deadline.
 update public.safety_removal_cases set
  assigned_to=case when action='assign' then target else assigned_to end,
  priority=case when action='escalate' then 'critical' else priority end,
  workflow_escalated_at=case when action='escalate' then clock_timestamp() else workflow_escalated_at end,
  revision=revision+1,updated_at=clock_timestamp() where id=p_id;
 insert into public.safety_removal_history(case_id,actor_id,action,internal_note,prior_owner,next_owner)
 values(p_id,actor,case when action='escalate' then 'escalated' when c.assigned_to is null then 'assigned' else 'reassigned' end,
 note,c.assigned_to,case when action='assign' then target else c.assigned_to end);
 insert into public.admin_audit_log(actor_id,actor_role,action,entity_type,entity_id,request_id,metadata)
 values(actor,public.admin_current_operator_role(),'safety.'||action,'safety_removal',p_id::text,p_command_id::text,
 jsonb_build_object('revision',c.revision+1,'priorOwner',c.assigned_to,'nextOwner',case when action='assign' then target else c.assigned_to end));
 perform public.enqueue_domain_event('moderation:global','moderation.safety.updated',p_id,
 jsonb_build_object('caseId',p_id),'safety-update:'||p_id::text||':'||(c.revision+1)::text);
 result:=jsonb_build_object('id',p_id,'revision',c.revision+1,'outcome','saved');
 insert into public.safety_removal_receipts values(actor,p_command_id,f,result);
 return result;
end$$;

create function public.admin_safety_assignment_v1(p_id uuid,p_after uuid default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare c public.safety_removal_cases%rowtype; items jsonb; allowed boolean;
begin
 perform public.safety_removal_authorize_v1(false,p_id);
 select * into c from public.safety_removal_cases where id=p_id;
 allowed:=exists(select 1 from safety_ownership_private.settings where singleton and enabled)
 and c.closed_at is null and public.admin_user_has_permission('moderation.write')
 and (public.admin_user_has_permission('admin.manage') or c.assigned_to=auth.uid() or c.assigned_to is null);
 select coalesce(jsonb_agg(jsonb_build_object('id',e.id,'label',e.display_name) order by e.id),'[]') into items
 from (select e.id,coalesce(nullif(e.display_name,''),'Employee') display_name from public.admin_employees e
 where allowed and (p_after is null or e.id>p_after) and safety_ownership_private.eligible(e.id,c.queue='restricted_safety')
 and (public.admin_user_has_permission('admin.manage') or c.assigned_to=auth.uid() or e.id=auth.uid()) order by e.id limit 51) e;
 return jsonb_build_object('id',p_id,'revision',c.revision,'owner',c.assigned_to,'can_assign',coalesce(allowed,false),
 'items',case when jsonb_array_length(items)>50 then items-50 else items end,
 'next',case when jsonb_array_length(items)>50 then items#>>'{49,id}' else null end);
end$$;

-- Refuse to overwrite drifted functions. Preserve exact installed definitions for rollback.
do $patch$
declare signature text; original text; updated text;
begin
 foreach signature in array array['public.admin_safety_removal_command_v1(uuid,bigint,uuid,jsonb)','public.get_admin_safety_conversation_v1(uuid)'] loop
  original:=pg_get_functiondef(signature::regprocedure);
  if signature like '%admin_safety_removal_command%' then
   if md5(original)<>'4ac8874d5887dfa4096d479e2af801b5' then raise exception 'Unexpected removal command';end if;
   updated:=replace(original,'perform public.safety_removal_authorize_v1(true,p_id);',
    'if p_input->>''action'' in (''assign'',''escalate'') then return safety_ownership_private.command(p_id,p_revision,p_command_id,p_input);end if;'
    ||chr(10)||' perform public.safety_removal_authorize_v1(true,p_id);');
  else
   if md5(original)<>'6dec60eb42072b2c9a12be0a5b969c3e' then raise exception 'Unexpected removal conversation';end if;
   updated:=replace(original,'h.internal_note,h.public_message,','h.internal_note,h.public_message,'||chr(10)||
    '(select display_name from public.admin_employees where id=h.next_owner) next_owner_name,');
   updated:=replace(updated,$a$return item||jsonb_build_object('replies'$a$,
    $b$return item||jsonb_build_object('owner_name',(select display_name from public.admin_employees where id=(item->>'assigned_to')::uuid),'ownership_enabled',exists(select 1 from safety_ownership_private.settings where singleton and enabled))||jsonb_build_object('replies'$b$);
  end if;
  if updated=original then raise exception 'Required patch anchor missing';end if;
  execute updated;
  insert into safety_ownership_private.rollback values(signature,original,md5(pg_get_functiondef(signature::regprocedure)));
 end loop;
end$patch$;
revoke all on all functions in schema safety_ownership_private from public,anon,authenticated,service_role,doji_employee;
revoke all on function public.admin_safety_assignment_v1(uuid,uuid) from public,anon,authenticated,service_role,doji_employee;
grant execute on function public.admin_safety_assignment_v1(uuid,uuid) to doji_employee;
commit;
