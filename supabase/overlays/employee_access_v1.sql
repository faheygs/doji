-- Employee-only administration. Install disabled; no member contracts or mail integration.
begin;
set local lock_timeout='2s';
set local statement_timeout='8s';
create table portal_identity_private.employee_access_settings (
 singleton boolean primary key check(singleton), enabled boolean not null default false
);
insert into portal_identity_private.employee_access_settings values(true,false);
create table portal_identity_private.employee_groups (
 id uuid primary key, name text not null check(length(btrim(name)) between 1 and 80),
 revision bigint not null default 1 check(revision>0), updated_at timestamptz not null default clock_timestamp()
);
create unique index employee_groups_name on portal_identity_private.employee_groups(lower(btrim(name)));
create table portal_identity_private.employee_group_members (
 group_id uuid not null references portal_identity_private.employee_groups(id) on delete restrict,
 employee_id uuid not null references public.admin_employees(id) on delete restrict,
 primary key(group_id,employee_id)
);
create table portal_identity_private.employee_access_receipts (
 actor_id uuid not null references portal_identity_private.staff_actors(id), request_id uuid not null,
 target_id uuid not null, action text not null, input jsonb not null, result jsonb not null,
 reason text not null, occurred_at timestamptz not null default clock_timestamp(),
 primary key(actor_id,request_id)
);
create index employee_access_history on portal_identity_private.employee_access_receipts(target_id,occurred_at desc,request_id desc);
alter table portal_identity_private.employee_access_settings enable row level security;
alter table portal_identity_private.employee_groups enable row level security;
alter table portal_identity_private.employee_group_members enable row level security;
alter table portal_identity_private.employee_access_receipts enable row level security;
revoke all on portal_identity_private.employee_access_settings,portal_identity_private.employee_groups,
 portal_identity_private.employee_group_members,portal_identity_private.employee_access_receipts
 from public,anon,authenticated,doji_employee,doji_business,service_role,doji_identity_resolver,doji_employee_application;

-- Invalidations cover both the new replacement and the retained individual-role command.
-- Payloads carry identifiers only. A personal channel never grants moderation reads.
create function portal_identity_private.employee_access_hint_v1() returns trigger
language plpgsql security definer set search_path='' as $$begin
 if new.roles is not distinct from old.roles and new.status is not distinct from old.status then return new;end if;
 if exists(select 1 from portal_identity_private.employee_access_settings where singleton and enabled) then
  perform public.enqueue_domain_event('staff:access:'||new.id::text,'employee.access.changed',new.id,jsonb_build_object('version',1),null);
  perform public.enqueue_domain_event('staff:access:directory','employee.directory.changed',new.id,jsonb_build_object('version',1),null);
 end if;
 return new;
end$$;
revoke all on function portal_identity_private.employee_access_hint_v1() from public,anon,authenticated,doji_employee,doji_business,service_role,doji_identity_resolver,doji_employee_application;
create trigger employee_access_hint_v1 after update of roles,status on public.admin_employees
 for each row execute function portal_identity_private.employee_access_hint_v1();

create function portal_identity_private.employee_access_replace_v1(p_actor uuid,p_input jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare target public.admin_employees%rowtype; chosen text[]; prior jsonb; outcome jsonb; action text:=p_input->>'action';
begin
 if action not in ('replace','disable') or action is null or
  (select count(*) from jsonb_object_keys(p_input))<>6 or
  not p_input ?& array['action','target','expectedVersion','roles','reason','requestId'] or
  jsonb_typeof(p_input->'roles') is distinct from 'array' or jsonb_array_length(p_input->'roles')>5 then
  raise exception using errcode='22023',message='Invalid access replacement';end if;
 select array_agg(value order by value) into chosen from jsonb_array_elements_text(p_input->'roles');
 chosen:=coalesce(chosen,'{}');
 if not chosen <@ array['super_admin','operations','moderator','legal_reviewer','business_reviewer']::text[] or
  cardinality(chosen)<>(select count(distinct x) from unnest(chosen) x) or
  (action='disable' and cardinality(chosen)<>0) then
  raise exception using errcode='22023',message='Invalid employee roles';end if;
 select e.* into target from public.admin_employees e
  join portal_identity_private.staff_actors a on a.id=e.id and a.employee_principal_id=e.id
  where e.id=(p_input->>'target')::uuid for update of e;
 if not found then raise exception using errcode='42501',message='Mapped employee required';end if;
 if target.updated_at is distinct from (p_input->>'expectedVersion')::timestamptz then
  raise exception using errcode='PT409',message='Employee access changed; reload before saving';end if;
 if action='replace' and target.status='disabled' then
  raise exception using errcode='22023',message='Employee activation is separate from access preparation';end if;
 if target.status='active' and 'super_admin'=any(target.roles) and
  (action='disable' or not 'super_admin'=any(chosen)) and not exists(
   select 1 from public.admin_employees e join portal_identity_private.principals p on p.id=e.id and p.realm='employee' and p.state='active'
   where e.id<>target.id and e.status='active' and 'super_admin'=any(e.roles)
    and exists(select 1 from portal_identity_private.identities i where i.principal_id=e.id and i.realm='employee' and not i.revoked)) then
  raise exception using errcode='22023',message='Keep at least one active super administrator';end if;
 prior:=jsonb_build_object('roles',target.roles,'status',target.status);
 update public.admin_employees set roles=chosen,
  status=case when action='disable' then 'disabled' else status end,updated_at=clock_timestamp()
  where id=target.id returning * into target;
 outcome:=jsonb_build_object('roles',target.roles,'status',target.status,'version',target.updated_at);
 insert into public.admin_employee_access_events(actor_id,employee_id,action,reason,request_id,previous_state,next_state)
  values(p_actor,target.id,'employee.access_replaced',p_input->>'reason',p_input->>'requestId',prior,outcome);
 insert into public.admin_audit_log(actor_id,actor_role,action,entity_type,entity_id,reason,request_id,metadata)
  values(p_actor,'super_admin','employee.access_replaced','employee',target.id::text,p_input->>'reason',p_input->>'requestId',jsonb_build_object('before',prior,'after',outcome));
 return jsonb_build_object('before',prior,'after',outcome);
end$$;
revoke all on function portal_identity_private.employee_access_replace_v1(uuid,jsonb)
 from public,anon,authenticated,doji_employee,doji_business,service_role,doji_identity_resolver,doji_employee_application;

create function portal_identity_private.employee_group_replace_v1(p_input jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare target portal_identity_private.employee_groups%rowtype; members uuid[]; prior jsonb; outcome jsonb;
 action text:=p_input->>'action';
begin
 if action not in ('create-group','replace-members') or action is null or
  (select count(*) from jsonb_object_keys(p_input))<>7 or
  not p_input ?& array['action','target','expectedRevision','name','members','reason','requestId'] or
  jsonb_typeof(p_input->'members') is distinct from 'array' or jsonb_array_length(p_input->'members')>100 or
  jsonb_typeof(p_input->'name') is distinct from 'string' or length(btrim(p_input->>'name')) not between 1 and 80 then
  raise exception using errcode='22023',message='Invalid membership change';end if;
 select coalesce(array_agg(value::uuid order by value::uuid),'{}') into members from jsonb_array_elements_text(p_input->'members');
 if cardinality(members)<>(select count(distinct x) from unnest(members) x) or
  exists(select 1 from unnest(members) m where not exists(select 1 from public.admin_employees e
   join portal_identity_private.staff_actors a on a.id=e.id and a.employee_principal_id=e.id where e.id=m)) then
  raise exception using errcode='22023',message='Choose mapped employees';end if;
 select * into target from portal_identity_private.employee_groups where id=(p_input->>'target')::uuid for update;
 if action='create-group' then
  if found or p_input->'expectedRevision'<>'null'::jsonb then raise exception using errcode='PT409',message='Group already exists';end if;
  if (select count(*) from portal_identity_private.employee_groups)>=100 then raise exception using errcode='22023',message='Group limit reached';end if;
  prior:=null;
  insert into portal_identity_private.employee_groups(id,name) values((p_input->>'target')::uuid,btrim(p_input->>'name')) returning * into target;
 else
  if not found or target.revision is distinct from (p_input->>'expectedRevision')::bigint then
   raise exception using errcode='PT409',message='Group changed; reload before saving';end if;
  prior:=jsonb_build_object('name',target.name,'members',coalesce((select jsonb_agg(employee_id order by employee_id)
    from portal_identity_private.employee_group_members where group_id=target.id),'[]'::jsonb));
  update portal_identity_private.employee_groups set name=btrim(p_input->>'name'),revision=revision+1,updated_at=clock_timestamp()
   where id=target.id returning * into target;
 end if;
 delete from portal_identity_private.employee_group_members where group_id=target.id;
 insert into portal_identity_private.employee_group_members select target.id,m from unnest(members) m;
 outcome:=jsonb_build_object('name',target.name,'members',members,'revision',target.revision);
 perform public.enqueue_domain_event('staff:access:directory','employee.directory.changed',target.id,jsonb_build_object('version',1),null);
 return jsonb_build_object('before',prior,'after',outcome);
exception when unique_violation then raise exception using errcode='22023',message='Group name is already used';
end$$;
revoke all on function portal_identity_private.employee_group_replace_v1(jsonb)
 from public,anon,authenticated,doji_employee,doji_business,service_role,doji_identity_resolver,doji_employee_application;

create function portal_identity_private.employee_access_snapshot_v1(p_args jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 if p_args<>'{}'::jsonb then raise exception using errcode='22023',message='Invalid access read';end if;
 result:=portal_identity_private.employee_directory_v1();
 return result||jsonb_build_object('groups',coalesce((select jsonb_agg(jsonb_build_object(
  'id',g.id,'name',g.name,'revision',g.revision,'members',coalesce((select jsonb_agg(employee_id order by employee_id)
  from portal_identity_private.employee_group_members where group_id=g.id),'[]'::jsonb)) order by lower(g.name),g.id)
  from portal_identity_private.employee_groups g),'[]'::jsonb));
end$$;
revoke all on function portal_identity_private.employee_access_snapshot_v1(jsonb)
 from public,anon,authenticated,doji_employee,doji_business,service_role,doji_identity_resolver,doji_employee_application;

create function portal_identity_private.employee_access_rpc_v1(
 p_issuer text,p_audience text,p_subject text,p_session text,p_mfa boolean,p_name text,p_args jsonb
) returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid; result jsonb; prior portal_identity_private.employee_access_receipts%rowtype; args jsonb;
 claims text:=coalesce(current_setting('request.jwt.claims',true),'');
 claim text:=coalesce(current_setting('request.jwt.claim',true),'');
 sub text:=coalesce(current_setting('request.jwt.claim.sub',true),'');
 role_claim text:=coalesce(current_setting('request.jwt.claim.role',true),'');
 email text:=coalesce(current_setting('request.jwt.claim.email',true),'');
begin
 if p_args is null or jsonb_typeof(p_args)<>'object' or octet_length(p_args::text)>16000 or
  p_name not in ('employee_access_snapshot_v1','employee_access_command_v1','employee_access_history_v1','employee_access_channels_v1') or p_name is null then
  raise exception using errcode='22023',message='Invalid employee access operation';end if;
 -- Same ordering as the retained role bridge: serialize before actor row locks.
 if p_name='employee_access_command_v1' then perform pg_advisory_xact_lock(92610001);end if;
 uid:=portal_identity_private.employee_actor_v1(p_issuer,p_audience,p_subject,p_session,p_mfa);
 perform 1 from portal_identity_private.employee_access_settings where singleton and enabled for share;
 if not found then raise exception using errcode='55000',message='Employee access management is disabled';end if;
 perform set_config('request.jwt.claim','',true);perform set_config('request.jwt.claim.sub','',true);
 perform set_config('request.jwt.claim.role','',true);perform set_config('request.jwt.claim.email','',true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',uid,'role','doji_employee','aal','aal2')::text,true);
 if p_name='employee_access_channels_v1' then
  if p_args<>'{}'::jsonb then raise exception using errcode='22023',message='Invalid channel request';end if;
  result:=jsonb_build_array('staff:access:'||uid::text);
  if public.admin_user_has_permission('admin.manage') then result:=result||jsonb_build_array('staff:access:directory');end if;
 else
  if not public.admin_user_has_permission('admin.manage') then raise exception using errcode='42501',message='Super administrator required';end if;
  if p_name='employee_access_snapshot_v1' then result:=portal_identity_private.employee_access_snapshot_v1(p_args);
  elsif p_name='employee_access_history_v1' then
   if not p_args ?& array['p_target','p_before_at','p_before_id'] or (select count(*) from jsonb_object_keys(p_args))<>3 then
    raise exception using errcode='22023',message='Invalid history read';end if;
   if (p_args->>'p_before_at' is null)<>(p_args->>'p_before_id' is null) then raise exception using errcode='22023',message='Invalid history cursor';end if;
   select jsonb_build_object('items',coalesce(jsonb_agg(to_jsonb(h) order by h.occurred_at desc,h.request_id desc),'[]'::jsonb)) into result from (
    select r.request_id,r.actor_id,coalesce(e.display_name,'Employee') as actor_name,r.action,r.reason,r.result,r.occurred_at
    from portal_identity_private.employee_access_receipts r left join public.admin_employees e on e.id=r.actor_id
    where r.target_id=(p_args->>'p_target')::uuid and (p_args->>'p_before_at' is null or
     (r.occurred_at,r.request_id)<((p_args->>'p_before_at')::timestamptz,(p_args->>'p_before_id')::uuid))
    order by r.occurred_at desc,r.request_id desc limit 20) h;
  else
   if not p_args ? 'p_input' or (select count(*) from jsonb_object_keys(p_args))<>1 then raise exception using errcode='22023',message='Invalid command';end if;
   args:=p_args->'p_input';
   if jsonb_typeof(args) is distinct from 'object' or jsonb_typeof(args->'reason') is distinct from 'string' or
    length(btrim(args->>'reason')) not between 10 and 1000 or args->>'reason'<>btrim(args->>'reason') or
    (args->>'requestId')::uuid is null or (args->>'target')::uuid is null then
    raise exception using errcode='22023',message='Employee, reason and request ID required';end if;
   select * into prior from portal_identity_private.employee_access_receipts where actor_id=uid and request_id=(args->>'requestId')::uuid;
   if found then
    if prior.input<>args then raise exception using errcode='22023',message='Request ID already used';end if;
    result:=prior.result||jsonb_build_object('replayed',true);
   else
    if args->>'action' in ('replace','disable') then result:=portal_identity_private.employee_access_replace_v1(uid,args);
    else result:=portal_identity_private.employee_group_replace_v1(args);end if;
    result:=result||jsonb_build_object('target',args->>'target','requestId',args->>'requestId','action',args->>'action','replayed',false);
    insert into portal_identity_private.employee_access_receipts(actor_id,request_id,target_id,action,input,result,reason)
     values(uid,(args->>'requestId')::uuid,(args->>'target')::uuid,args->>'action',args,result,args->>'reason');
   end if;
  end if;
 end if;
 perform set_config('request.jwt.claims',claims,true);perform set_config('request.jwt.claim',claim,true);
 perform set_config('request.jwt.claim.sub',sub,true);perform set_config('request.jwt.claim.role',role_claim,true);perform set_config('request.jwt.claim.email',email,true);
 return result;
exception when others then
 perform set_config('request.jwt.claims',claims,true);perform set_config('request.jwt.claim',claim,true);
 perform set_config('request.jwt.claim.sub',sub,true);perform set_config('request.jwt.claim.role',role_claim,true);perform set_config('request.jwt.claim.email',email,true);
 raise;
end$$;
revoke all on function portal_identity_private.employee_access_rpc_v1(text,text,text,text,boolean,text,jsonb)
 from public,anon,authenticated,doji_employee,doji_business,service_role,doji_identity_resolver,doji_employee_application;
grant execute on function portal_identity_private.employee_access_rpc_v1(text,text,text,text,boolean,text,jsonb) to doji_employee_application;
commit;
