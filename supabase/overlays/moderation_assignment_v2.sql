-- Employee-only assignment. Disabled until Staging qualification; no decisions or sends.
begin;
set local lock_timeout='2s';
set local statement_timeout='15s';
create schema moderation_assignment_private;
revoke all on schema moderation_assignment_private from public,anon,authenticated,service_role,doji_employee;
create table moderation_assignment_private.settings(singleton boolean primary key check(singleton),enabled boolean not null);
insert into moderation_assignment_private.settings values(true,false);
create table moderation_assignment_private.receipts(actor uuid not null,request_id uuid not null,fingerprint text not null,result jsonb not null,primary key(actor,request_id));
create table moderation_assignment_private.rollback(signature text primary key,definition text not null,installed_hash text not null);
alter table moderation_assignment_private.settings enable row level security;
alter table moderation_assignment_private.receipts enable row level security;
alter table moderation_assignment_private.rollback enable row level security;
revoke all on all tables in schema moderation_assignment_private from public,anon,authenticated,service_role,doji_employee;
alter table staff_workflow_private.history add column reason text;

-- Legacy callers may still claim/initially assign. New release or reasonless
-- reassignment must not bypass the new command; old identical receipts stay valid.
do $guard$
declare sig text:='public.admin_case_ownership_command_v1(text,uuid,bigint,text,text,uuid,uuid)'; original text; marker text; updated text;
begin
 original:=pg_get_functiondef(sig::regprocedure);
 marker:=' prior:=own.assigned_to;';
 if md5(original)<>'4982e996693011a8d01abcc136bbcfae' or cardinality(string_to_array(original,marker))<>2 then raise exception 'Ownership command baseline changed';end if;
 updated:=replace(original,marker,marker||$patch$
 if p_kind in ('appeal','suggestion') and exists(select 1 from moderation_assignment_private.settings where singleton and enabled) then
  if p_action='release' or own.assigned_to is not null then
   raise exception using errcode='22023',message='Use reason-required moderation reassignment';end if;
  if not moderation_assignment_private.eligible(p_kind,p_id,target) then
   raise exception using errcode='42501',message='Employee cannot own this record';end if;
 end if;
$patch$);
 -- Match the v2 lock order before taking a source lock. An identity revocation
 -- cannot race a legacy initial assignment while the new workflow is enabled.
 marker:=' perform staff_workflow_private.authorize(p_kind);'||chr(10)||' if p_action=';
 if cardinality(string_to_array(updated,marker))<>2 then raise exception 'Ownership authorization anchor changed';end if;
 updated:=replace(updated,marker,$patch$
 if p_kind in ('appeal','suggestion') and exists(select 1 from moderation_assignment_private.settings where singleton and enabled) then
  perform 1 from portal_identity_private.principals where id in(actor,target) order by id for share;
  perform 1 from portal_identity_private.identities where principal_id in(actor,target) and realm='employee' order by principal_id,subject for share;
 end if;
$patch$||marker);
 execute updated;
 insert into moderation_assignment_private.rollback values(sig,original,md5(pg_get_functiondef(sig::regprocedure)));
end$guard$;

create function moderation_assignment_private.eligible(p_kind text,p_id uuid,p_employee uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select staff_workflow_private.eligible(p_kind,p_id,p_employee)
 and exists(select 1 from portal_identity_private.principals p
 join portal_identity_private.staff_actors a on a.id=p.id and a.employee_principal_id=p.id and a.legacy_auth_id is null
 where p.id=p_employee and p.realm='employee' and p.state='active'
 and exists(select 1 from portal_identity_private.identities i where i.principal_id=p.id and i.realm='employee' and not i.revoked))
$$;

create function public.admin_moderation_assignment_v2(p_kind text,p_id uuid,p_after uuid default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare result jsonb; items jsonb; allowed boolean;
begin
 if p_kind is null or p_kind not in ('suggestion','appeal') then raise exception using errcode='22023',message='Unsupported moderation assignment';end if;
 result:=public.get_admin_case_ownership_v1(p_kind,p_id);
 allowed:=exists(select 1 from moderation_assignment_private.settings where singleton and enabled)
 and (result->>'actionable')::boolean and
 (public.admin_user_has_permission('admin.manage') or (result->>'assigned_to')::uuid=auth.uid() or result->>'assigned_to' is null);
 select coalesce(jsonb_agg(jsonb_build_object('id',e.id,'label',e.display_name) order by e.id),'[]') into items
 from (select e.id,coalesce(nullif(e.display_name,''),'Employee') display_name from public.admin_employees e
 where allowed and (p_after is null or e.id>p_after) and moderation_assignment_private.eligible(p_kind,p_id,e.id)
 and (public.admin_user_has_permission('admin.manage') or result->>'assigned_to'=auth.uid()::text or e.id=auth.uid())
 order by e.id limit 51) e;
 return result||jsonb_build_object('can_release',false,'can_assign',coalesce(allowed,false),
 'items',case when jsonb_array_length(items)>50 then items-50 else items end,
 'next',case when jsonb_array_length(items)>50 then items#>>'{49,id}' else null end);
end$$;

create function public.admin_assign_moderation_v2(p_kind text,p_id uuid,p_revision bigint,p_source_version text,p_target uuid,p_request_id uuid,p_reason text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_actor uuid:=auth.uid(); own staff_workflow_private.ownership%rowtype; source jsonb;
 receipt moderation_assignment_private.receipts%rowtype; f text; result jsonb;
begin
 perform 1 from moderation_assignment_private.settings where singleton and enabled for share;
 if not found then raise exception using errcode='55000',message='Moderation assignment unavailable';end if;
 if p_kind is null or p_kind not in ('suggestion','appeal') or p_id is null or p_target is null
 or p_revision is null or p_revision<0 or p_request_id is null or p_source_version is null
 or length(p_source_version) not between 1 and 64 or p_reason is null or p_reason<>btrim(p_reason)
 or length(p_reason)>1000 then raise exception using errcode='22023',message='Invalid assignment';end if;
 perform staff_workflow_private.authorize(p_kind);
 perform 1 from public.admin_employees where id in(v_actor,p_target) order by id for share;
 perform 1 from portal_identity_private.principals where id in(v_actor,p_target) order by id for share;
 perform 1 from portal_identity_private.identities where principal_id in(v_actor,p_target) and realm='employee' order by principal_id,subject for share;
 perform staff_workflow_private.authorize(p_kind);
 -- Source authority is rechecked even on receipt replay, without imposing the new owner/state.
 perform staff_workflow_private.source(p_kind,p_id);
 f:=encode(extensions.digest(jsonb_build_array(p_kind,p_id,p_revision,p_source_version,p_target,p_reason)::text,'sha256'),'hex');
 perform pg_advisory_xact_lock(hashtextextended('moderation-assignment:'||v_actor||':'||p_request_id,0));
 select * into receipt from moderation_assignment_private.receipts where actor=v_actor and request_id=p_request_id;
 if found then
  if receipt.fingerprint<>f then raise exception using errcode='22023',message='Retry key belongs to another assignment';end if;
  return receipt.result;
 end if;
 source:=staff_workflow_private.source(p_kind,p_id,true);
 if source->>'source_version'<>p_source_version or not (source->>'actionable')::boolean then
  raise exception using errcode='PT409',message='Record changed; refresh before assigning';end if;
 insert into staff_workflow_private.ownership(kind,case_id) values(p_kind,p_id) on conflict do nothing;
 select * into own from staff_workflow_private.ownership where kind=p_kind and case_id=p_id for update;
 if own.revision<>p_revision then raise exception using errcode='PT409',message='Owner changed; refresh before assigning';end if;
 if not public.admin_user_has_permission('admin.manage') and
 not coalesce(own.assigned_to=v_actor or (own.assigned_to is null and p_target=v_actor),false) then
  raise exception using errcode='42501',message='Only the owner or administrator may reassign';end if;
 if own.assigned_to is not null and length(p_reason)<10 then
  raise exception using errcode='22023',message='Enter a reassignment reason';end if;
 if own.assigned_to=p_target then raise exception using errcode='PT409',message='Assignment is already current';end if;
 if not moderation_assignment_private.eligible(p_kind,p_id,p_target) then
  raise exception using errcode='42501',message='Employee cannot own this record';end if;
 update staff_workflow_private.ownership set assigned_to=p_target,revision=revision+1,updated_at=clock_timestamp() where kind=p_kind and case_id=p_id;
 insert into staff_workflow_private.history(kind,case_id,revision,actor_id,prior_owner,next_owner,action,reason)
 values(p_kind,p_id,own.revision+1,v_actor,own.assigned_to,p_target,'assign',nullif(p_reason,''));
 -- Existing ownership trigger emits only staff invalidation; source/member state is untouched.
 result:=jsonb_build_object('kind',p_kind,'id',p_id,'revision',own.revision+1,'assigned_to',p_target);
 insert into moderation_assignment_private.receipts values(v_actor,p_request_id,f,result);
 return result;
end$$;

create function public.admin_moderation_assignment_history_v2(p_kind text,p_id uuid,p_before bigint default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare items jsonb;
begin
 if p_kind is null or p_kind not in ('suggestion','appeal') or p_before<1 then raise exception using errcode='22023',message='Invalid assignment history';end if;
 perform staff_workflow_private.authorize(p_kind);
 perform staff_workflow_private.source(p_kind,p_id);
 select coalesce(jsonb_agg(to_jsonb(h) order by revision desc),'[]') into items from (
  select h.revision,h.occurred_at,h.reason,h.actor_id,h.prior_owner,h.next_owner,
   case when h.next_owner is null then 'assignment_cleared' when h.prior_owner is null then 'assigned' else 'reassigned' end action,
   coalesce(nullif(a.display_name,''),'Former employee') actor_name,
   case when h.next_owner is not null then coalesce(nullif(e.display_name,''),'Former employee') end owner_name
  from staff_workflow_private.history h left join public.admin_employees a on a.id=h.actor_id
  left join public.admin_employees e on e.id=h.next_owner
  where h.kind=p_kind and h.case_id=p_id and (p_before is null or h.revision<p_before) order by h.revision desc limit 21
 ) h;
 return jsonb_build_object('items',case when jsonb_array_length(items)>20 then items-20 else items end,
 'next',case when jsonb_array_length(items)>20 then (items#>>'{19,revision}')::bigint end);
end$$;
revoke all on all functions in schema moderation_assignment_private from public,anon,authenticated,service_role,doji_employee;
revoke all on function public.admin_moderation_assignment_v2(text,uuid,uuid),public.admin_assign_moderation_v2(text,uuid,bigint,text,uuid,uuid,text),public.admin_moderation_assignment_history_v2(text,uuid,bigint) from public,anon,authenticated,service_role;
grant execute on function public.admin_moderation_assignment_v2(text,uuid,uuid),public.admin_assign_moderation_v2(text,uuid,bigint,text,uuid,uuid,text),public.admin_moderation_assignment_history_v2(text,uuid,bigint) to doji_employee;
commit;
