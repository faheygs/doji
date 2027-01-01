-- Private HR records only. No identity, access, member or delivery writes.
begin;
set local lock_timeout='2s';
set local statement_timeout='8s';
create table portal_identity_private.employee_hr_settings (
 singleton boolean primary key check(singleton), enabled boolean not null default false
);
insert into portal_identity_private.employee_hr_settings values(true,false);
create table portal_identity_private.employee_work_records (
 employee_id uuid primary key references public.admin_employees(id) on delete restrict,
 team text not null default '' check(length(team)<=80), title text not null default '' check(length(title)<=120),
 manager_id uuid references public.admin_employees(id) on delete restrict,
 revision bigint not null default 1 check(revision>0), updated_at timestamptz not null default clock_timestamp(),
 check(manager_id is distinct from employee_id)
);
create index employee_work_manager on portal_identity_private.employee_work_records(manager_id,employee_id);
create table portal_identity_private.employee_onboarding (
 id uuid primary key, number bigint generated always as identity unique,
 name text not null check(length(btrim(name)) between 1 and 120),
 personal_email text not null default '' check(length(personal_email)<=254),
 team text not null default '' check(length(team)<=80), title text not null default '' check(length(title)<=120),
 manager_id uuid references public.admin_employees(id) on delete restrict,
 owner_id uuid not null references public.admin_employees(id) on delete restrict,
 start_date date, timezone text not null default 'UTC',
 status text not null default 'preparing' check(status in ('preparing','ready','cancelled')),
 revision bigint not null default 1 check(revision>0), updated_at timestamptz not null default clock_timestamp()
);
create table portal_identity_private.employee_hr_receipts (
 actor_id uuid not null references portal_identity_private.staff_actors(id), request_id uuid not null,
 target_id uuid not null, kind text not null, input jsonb not null, result jsonb not null,
 occurred_at timestamptz not null default clock_timestamp(), primary key(actor_id,request_id)
);
alter table portal_identity_private.employee_hr_settings enable row level security;
alter table portal_identity_private.employee_work_records enable row level security;
alter table portal_identity_private.employee_onboarding enable row level security;
alter table portal_identity_private.employee_hr_receipts enable row level security;
revoke all on portal_identity_private.employee_hr_settings,portal_identity_private.employee_work_records,
 portal_identity_private.employee_onboarding,portal_identity_private.employee_hr_receipts
 from public,anon,authenticated,service_role,doji_employee,doji_business,doji_identity_resolver,doji_employee_application;
revoke all on sequence portal_identity_private.employee_onboarding_number_seq
 from public,anon,authenticated,service_role,doji_employee,doji_business,doji_identity_resolver,doji_employee_application;

create function portal_identity_private.employee_hr_record_v1(p_kind text,p_id uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select case when p_kind='employee' then (
  select jsonb_build_object('id',e.id,'name',coalesce(e.display_name,'Employee'),'email',coalesce(c.email,''),
   'status',e.status,'team',coalesce(w.team,''),'title',coalesce(w.title,''),'managerId',w.manager_id,
   'managerName',m.display_name,'revision',coalesce(w.revision,0),'updatedAt',w.updated_at)
  from public.admin_employees e join portal_identity_private.staff_actors a on a.employee_principal_id=e.id
  left join portal_identity_private.employee_contacts c on c.id=e.id
  left join portal_identity_private.employee_work_records w on w.employee_id=e.id
  left join public.admin_employees m on m.id=w.manager_id where e.id=p_id
 ) else (
  select jsonb_build_object('id',h.id,'recordId','HR-'||lpad(h.number::text,greatest(4,length(h.number::text)),'0'),
   'name',h.name,'email',h.personal_email,'team',h.team,'title',h.title,'managerId',h.manager_id,
   'managerName',m.display_name,'ownerId',h.owner_id,'ownerName',o.display_name,'startDate',h.start_date,
   'timezone',h.timezone,'status',h.status,'revision',h.revision,'updatedAt',h.updated_at)
  from portal_identity_private.employee_onboarding h left join public.admin_employees m on m.id=h.manager_id
  left join public.admin_employees o on o.id=h.owner_id where h.id=p_id
 ) end
$$;

create function portal_identity_private.employee_hr_read_v1(p_name text,p_args jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare kind text:=p_args->>'p_kind'; result jsonb; search text; ids uuid[]; more boolean;
begin
 if kind is null or kind not in ('employee','onboarding') then raise exception using errcode='22023',message='Invalid HR record type';end if;
 if p_name='employee_hr_record_v1' then
  if not p_args ?& array['p_kind','p_id'] or (select count(*) from jsonb_object_keys(p_args))<>2 or (p_args->>'p_id')::uuid is null then
   raise exception using errcode='22023',message='Invalid HR record';end if;
  result:=portal_identity_private.employee_hr_record_v1(kind,(p_args->>'p_id')::uuid);
  return jsonb_build_object('record',result);
 end if;
 if not p_args ?& array['p_kind','p_search','p_after','p_view','p_manager','p_status','p_owner'] or
  (select count(*) from jsonb_object_keys(p_args))<>7 or jsonb_typeof(p_args->'p_search') is distinct from 'string' or
  length(p_args->>'p_search')>160 or p_args->>'p_view' not in ('all','reports') or p_args->>'p_view' is null or
  p_args->>'p_status' not in ('all','preparing','ready','cancelled') or p_args->>'p_status' is null then
  raise exception using errcode='22023',message='Invalid HR page';end if;
 search:=lower(btrim(p_args->>'p_search'));
 if kind='employee' then
  select array_agg(id order by id) into ids from (
   select e.id from public.admin_employees e join portal_identity_private.staff_actors a on a.employee_principal_id=e.id
   left join portal_identity_private.employee_contacts c on c.id=e.id
   left join portal_identity_private.employee_work_records w on w.employee_id=e.id
   where e.status='active' and (p_args->>'p_after' is null or e.id>(p_args->>'p_after')::uuid)
    and (search='' or strpos(lower(coalesce(e.display_name,'')||' '||coalesce(c.email,'')),search)>0)
    and (p_args->>'p_view'='all' or w.manager_id is not distinct from (p_args->>'p_manager')::uuid)
   order by e.id limit 51
  ) q;
 else
  select array_agg(id order by id) into ids from (
   select h.id from portal_identity_private.employee_onboarding h
   where (p_args->>'p_after' is null or h.id>(p_args->>'p_after')::uuid)
    and (search='' or strpos(lower(h.name||' '||h.personal_email||' HR-'||lpad(h.number::text,greatest(4,length(h.number::text)),'0')),search)>0)
    and (p_args->>'p_status'='all' or h.status=p_args->>'p_status')
    and (p_args->>'p_owner' is null or h.owner_id=(p_args->>'p_owner')::uuid)
   order by h.id limit 51
  ) q;
 end if;
 more:=coalesce(cardinality(ids)>50,false);
 select coalesce(jsonb_agg(portal_identity_private.employee_hr_record_v1(kind,i) order by i),'[]'::jsonb) into result from unnest(ids[1:50]) i;
 return jsonb_build_object('items',result,'hasMore',more);
end$$;

create function portal_identity_private.employee_hr_save_v1(p_actor uuid,p_input jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare kind text:=p_input->>'kind'; target uuid:=(p_input->>'target')::uuid;
 expected bigint:=(p_input->>'expectedRevision')::bigint; data jsonb:=p_input->'data'; prior jsonb; outcome jsonb;
 manager uuid:=(data->>'managerId')::uuid; owner_id uuid; cycle boolean;
begin
 if kind is null or kind not in ('employee','onboarding') or target is null or expected is null or expected<0 or
  not p_input ?& array['kind','target','expectedRevision','data','requestId'] or
  (select count(*) from jsonb_object_keys(p_input))<>5 or jsonb_typeof(data) is distinct from 'object' then
  raise exception using errcode='22023',message='Invalid HR change';end if;
 if not data ?& array['team','title','managerId'] or
  jsonb_typeof(data->'team') is distinct from 'string' or length(data->>'team')>80 or
  jsonb_typeof(data->'title') is distinct from 'string' or length(data->>'title')>120 then
  raise exception using errcode='22023',message='Invalid work details';end if;
 if manager is not null and not exists(select 1 from public.admin_employees e
  join portal_identity_private.staff_actors a on a.employee_principal_id=e.id where e.id=manager and e.status='active') then
  raise exception using errcode='22023',message='Select an active manager';end if;
 prior:=portal_identity_private.employee_hr_record_v1(kind,target);
 if kind='employee' then
  if (select count(*) from jsonb_object_keys(data))<>3 then raise exception using errcode='22023',message='Invalid work details';end if;
  if prior is null or prior->>'status'<>'active' then raise exception using errcode='42501',message='Active employee required';end if;
  if (prior->>'revision')::bigint<>expected then raise exception using errcode='PT409',message='Employee record changed';end if;
  with recursive ancestors as (
   select manager as id,array[target]::uuid[] as path,0 as depth
   union all
   select w.manager_id,a.path||a.id,a.depth+1 from ancestors a
   join portal_identity_private.employee_work_records w on w.employee_id=a.id
   where a.id is not null and not a.id=any(a.path) and a.depth<100
  ) select coalesce(bool_or(id=any(path) or depth=100),false) into cycle from ancestors;
  if cycle then raise exception using errcode='22023',message='Reporting line would create a cycle';end if;
  insert into portal_identity_private.employee_work_records(employee_id,team,title,manager_id)
   values(target,btrim(data->>'team'),btrim(data->>'title'),manager)
   on conflict(employee_id) do update set team=excluded.team,title=excluded.title,manager_id=excluded.manager_id,
    revision=employee_work_records.revision+1,updated_at=clock_timestamp();
 else
  if not data ?& array['name','email','ownerId','startDate','timezone','status'] or
   (select count(*) from jsonb_object_keys(data))<>9 or
   jsonb_typeof(data->'name') is distinct from 'string' or length(btrim(data->>'name')) not between 1 and 120 or
   jsonb_typeof(data->'email') is distinct from 'string' or length(data->>'email')>254 or
   ((data->>'email')<>'' and (data->>'email') !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$') or
   data->>'status' is null or data->>'status' not in ('preparing','ready','cancelled') or
   not exists(select 1 from pg_timezone_names where name=data->>'timezone') then
   raise exception using errcode='22023',message='Check onboarding details';end if;
  owner_id:=(data->>'ownerId')::uuid;
  if owner_id is null or not exists(select 1 from public.admin_employees e
   join portal_identity_private.staff_actors a on a.employee_principal_id=e.id where e.id=owner_id and e.status='active') then
   raise exception using errcode='22023',message='Select an active onboarding owner';end if;
  if data->>'status'='ready' and (btrim(data->>'team')='' or btrim(data->>'title')='' or data->>'email'='' or
   manager is null or data->>'startDate' is null) then raise exception using errcode='22023',message='Complete required onboarding details';end if;
  if coalesce((prior->>'revision')::bigint,0)<>expected then raise exception using errcode='PT409',message='Onboarding record changed';end if;
  insert into portal_identity_private.employee_onboarding(id,name,personal_email,team,title,manager_id,owner_id,start_date,timezone,status)
   values(target,btrim(data->>'name'),btrim(data->>'email'),btrim(data->>'team'),btrim(data->>'title'),manager,owner_id,(data->>'startDate')::date,data->>'timezone',data->>'status')
   on conflict(id) do update set name=excluded.name,personal_email=excluded.personal_email,team=excluded.team,title=excluded.title,
    manager_id=excluded.manager_id,owner_id=excluded.owner_id,start_date=excluded.start_date,timezone=excluded.timezone,status=excluded.status,
    revision=employee_onboarding.revision+1,updated_at=clock_timestamp();
 end if;
 outcome:=portal_identity_private.employee_hr_record_v1(kind,target);
 perform public.enqueue_domain_event('staff:access:directory','employee.directory.changed',target,jsonb_build_object('version',1),null);
 return jsonb_build_object('before',prior,'after',outcome);
end$$;

create function portal_identity_private.employee_hr_rpc_v1(
 p_issuer text,p_audience text,p_subject text,p_session text,p_mfa boolean,p_name text,p_args jsonb
) returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid; result jsonb; command_input jsonb; prior portal_identity_private.employee_hr_receipts%rowtype;
 claims text:=coalesce(current_setting('request.jwt.claims',true),''); claim text:=coalesce(current_setting('request.jwt.claim',true),'');
 sub text:=coalesce(current_setting('request.jwt.claim.sub',true),''); role_claim text:=coalesce(current_setting('request.jwt.claim.role',true),'');
 email text:=coalesce(current_setting('request.jwt.claim.email',true),'');
begin
 if p_args is null or jsonb_typeof(p_args)<>'object' or octet_length(p_args::text)>16000 or
  p_name is null or p_name not in ('employee_hr_page_v1','employee_hr_record_v1','employee_hr_command_v1') then
  raise exception using errcode='22023',message='Invalid HR operation';end if;
 -- Serialize reporting-line edits and command receipts before the actor lock.
 if p_name='employee_hr_command_v1' then perform pg_advisory_xact_lock(92610002);end if;
 uid:=portal_identity_private.employee_actor_v1(p_issuer,p_audience,p_subject,p_session,p_mfa);
 perform 1 from portal_identity_private.employee_hr_settings where singleton and enabled for share;
 if not found then raise exception using errcode='55000',message='HR is not enabled';end if;
 perform set_config('request.jwt.claim','',true);perform set_config('request.jwt.claim.sub','',true);
 perform set_config('request.jwt.claim.role','',true);perform set_config('request.jwt.claim.email','',true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',uid,'role','doji_employee','aal','aal2')::text,true);
 if not public.admin_user_has_permission('admin.manage') then raise exception using errcode='42501',message='HR administration permission required';end if;
 if p_name='employee_hr_command_v1' then
  if not p_args ? 'p_input' or (select count(*) from jsonb_object_keys(p_args))<>1 then raise exception using errcode='22023',message='Invalid HR command';end if;
  command_input:=p_args->'p_input';
  if jsonb_typeof(command_input) is distinct from 'object' or (command_input->>'requestId')::uuid is null then raise exception using errcode='22023',message='Request ID required';end if;
  select * into prior from portal_identity_private.employee_hr_receipts where actor_id=uid and request_id=(command_input->>'requestId')::uuid;
  if found then
   if prior.input<>command_input then raise exception using errcode='22023',message='Request ID already used';end if;
   result:=prior.result||jsonb_build_object('replayed',true);
  else
   result:=portal_identity_private.employee_hr_save_v1(uid,command_input)||jsonb_build_object('requestId',command_input->>'requestId','target',command_input->>'target','kind',command_input->>'kind','replayed',false);
   insert into portal_identity_private.employee_hr_receipts(actor_id,request_id,target_id,kind,input,result)
    values(uid,(command_input->>'requestId')::uuid,(command_input->>'target')::uuid,command_input->>'kind',command_input,result);
  end if;
 else result:=portal_identity_private.employee_hr_read_v1(p_name,p_args);end if;
 perform set_config('request.jwt.claims',claims,true);perform set_config('request.jwt.claim',claim,true);
 perform set_config('request.jwt.claim.sub',sub,true);perform set_config('request.jwt.claim.role',role_claim,true);perform set_config('request.jwt.claim.email',email,true);
 return result;
exception when others then
 perform set_config('request.jwt.claims',claims,true);perform set_config('request.jwt.claim',claim,true);
 perform set_config('request.jwt.claim.sub',sub,true);perform set_config('request.jwt.claim.role',role_claim,true);perform set_config('request.jwt.claim.email',email,true);raise;
end$$;
revoke all on function portal_identity_private.employee_hr_record_v1(text,uuid),portal_identity_private.employee_hr_read_v1(text,jsonb),
 portal_identity_private.employee_hr_save_v1(uuid,jsonb),portal_identity_private.employee_hr_rpc_v1(text,text,text,text,boolean,text,jsonb)
 from public,anon,authenticated,service_role,doji_employee,doji_business,doji_identity_resolver,doji_employee_application;
grant execute on function portal_identity_private.employee_hr_rpc_v1(text,text,text,text,boolean,text,jsonb) to doji_employee_application;
commit;
