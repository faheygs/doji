-- Employee-safe professional directory. No onboarding, role, account or member writes.
begin;
set local lock_timeout='2s';
set local statement_timeout='8s';
create table portal_identity_private.employee_people_settings (singleton boolean primary key check(singleton), enabled boolean not null default false);
insert into portal_identity_private.employee_people_settings values(true,false);
alter table portal_identity_private.employee_people_settings enable row level security;
revoke all on portal_identity_private.employee_people_settings from public,anon,authenticated,service_role,doji_employee,doji_business,doji_identity_resolver,doji_employee_application;
create function portal_identity_private.employee_people_record_v1(p_id uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('id',e.id,'name',coalesce(e.display_name,'Employee'),'email',coalesce(c.email,''),
  'team',coalesce(w.team,''),'title',coalesce(w.title,''),'managerId',m.id,'managerName',m.display_name)
 from public.admin_employees e join portal_identity_private.staff_actors a on a.employee_principal_id=e.id
 left join portal_identity_private.employee_contacts c on c.id=e.id
 left join portal_identity_private.employee_work_records w on w.employee_id=e.id
 left join public.admin_employees m on m.id=w.manager_id and m.status='active'
  and exists(select 1 from portal_identity_private.staff_actors ma where ma.employee_principal_id=m.id)
 where e.id=p_id and e.status='active'
$$;
create function portal_identity_private.employee_people_rpc_v1(
 p_issuer text,p_audience text,p_subject text,p_session text,p_mfa boolean,p_name text,p_args jsonb
) returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid; target uuid; ids uuid[]; result jsonb; search text;
begin
 if p_name is null or p_name not in ('employee_people_page_v1','employee_people_record_v1','employee_people_self_v1','employee_people_channels_v1')
  or p_args is null or jsonb_typeof(p_args)<>'object' or octet_length(p_args::text)>2000 then
  raise exception using errcode='22023',message='Invalid directory request';end if;
 uid:=portal_identity_private.employee_actor_v1(p_issuer,p_audience,p_subject,p_session,p_mfa);
 perform 1 from portal_identity_private.employee_people_settings where singleton and enabled for share;
 if not found then raise exception using errcode='55000',message='Employee directory is not enabled';end if;
 if p_name in ('employee_people_self_v1','employee_people_channels_v1') then
  if p_args<>'{}'::jsonb then raise exception using errcode='22023',message='Invalid employee request';end if;
  if p_name='employee_people_channels_v1' then return jsonb_build_array('staff:access:people');end if;
  return jsonb_build_object('record',portal_identity_private.employee_people_record_v1(uid));
 elsif p_name='employee_people_record_v1' then
  if not p_args ? 'p_id' or (select count(*) from jsonb_object_keys(p_args))<>1 or jsonb_typeof(p_args->'p_id') is distinct from 'string'
   then raise exception using errcode='22023',message='Employee required';end if;
  target:=(p_args->>'p_id')::uuid;
  return jsonb_build_object('record',portal_identity_private.employee_people_record_v1(target));
 end if;
 if not p_args ?& array['p_search','p_after','p_view','p_manager'] or (select count(*) from jsonb_object_keys(p_args))<>4 or
  jsonb_typeof(p_args->'p_search') is distinct from 'string' or length(p_args->>'p_search')>160 or
  p_args->>'p_view' is null or p_args->>'p_view' not in ('all','reports') or
  jsonb_typeof(p_args->'p_after') not in ('null','string') or jsonb_typeof(p_args->'p_manager') not in ('null','string') then
  raise exception using errcode='22023',message='Invalid directory page';end if;
 search:=lower(btrim(p_args->>'p_search'));
 select array_agg(id order by id) into ids from (
  select e.id from public.admin_employees e join portal_identity_private.staff_actors a on a.employee_principal_id=e.id
  left join portal_identity_private.employee_contacts c on c.id=e.id
  left join portal_identity_private.employee_work_records w on w.employee_id=e.id
  where e.status='active' and (p_args->>'p_after' is null or e.id>(p_args->>'p_after')::uuid)
   and (search='' or strpos(lower(coalesce(e.display_name,'')||' '||coalesce(c.email,'')||' '||coalesce(w.team,'')||' '||coalesce(w.title,'')),search)>0)
   and (p_args->>'p_view'='all' or w.manager_id is not distinct from (p_args->>'p_manager')::uuid)
  order by e.id limit 21
 ) q;
 select coalesce(jsonb_agg(portal_identity_private.employee_people_record_v1(i) order by i),'[]'::jsonb) into result from unnest(ids[1:20]) i;
 return jsonb_build_object('items',result,'hasMore',coalesce(cardinality(ids)>20,false));
end$$;
-- Separate from the privileged HR/group channel: never publish onboarding identifiers.
create function portal_identity_private.employee_people_hint_v1() returns trigger
language plpgsql security definer set search_path='' as $$
declare target uuid;
begin
 if not exists(select 1 from portal_identity_private.employee_people_settings where enabled) then return new;end if;
 if tg_table_name='employee_work_records' then target:=new.employee_id;else target:=new.id;end if;
 if not exists(select 1 from public.admin_employees e join portal_identity_private.staff_actors a on a.employee_principal_id=e.id where e.id=target and e.status='active') then
  if tg_table_name<>'admin_employees' or tg_op<>'UPDATE' then return new;end if;
  if old.status<>'active' then return new;end if;
 end if;
 perform public.enqueue_domain_event('staff:access:people','employee.people.changed',target,jsonb_build_object('version',1),null);
 return new;
end$$;
create trigger employee_people_work_hint after insert or update of team,title,manager_id on portal_identity_private.employee_work_records
 for each row execute function portal_identity_private.employee_people_hint_v1();
create trigger employee_people_identity_hint after insert or update of display_name,status on public.admin_employees
 for each row execute function portal_identity_private.employee_people_hint_v1();
create trigger employee_people_contact_hint after insert or update of email on portal_identity_private.employee_contacts
 for each row execute function portal_identity_private.employee_people_hint_v1();
revoke all on function portal_identity_private.employee_people_record_v1(uuid),portal_identity_private.employee_people_hint_v1(),
 portal_identity_private.employee_people_rpc_v1(text,text,text,text,boolean,text,jsonb)
 from public,anon,authenticated,service_role,doji_employee,doji_business,doji_identity_resolver,doji_employee_application;
grant execute on function portal_identity_private.employee_people_rpc_v1(text,text,text,text,boolean,text,jsonb) to doji_employee_application;
commit;
