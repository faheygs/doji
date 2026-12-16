-- Employee-only search and reason-free membership saves. Member contracts are unchanged.
begin;
set local lock_timeout='2s';
set local statement_timeout='8s';
create function portal_identity_private.employee_access_directory_v2(p_args jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare result jsonb; rows jsonb; ids uuid[]; term text; cursor_id uuid;
begin
 if auth.jwt()->>'role' is distinct from 'doji_employee' or not public.admin_user_has_permission('admin.manage') then
  raise exception using errcode='42501',message='Employee super administrator required';end if;
 if p_args is null or jsonb_typeof(p_args)<>'object' or
  not p_args ?& array['p_search','p_after','p_ids'] or (select count(*) from jsonb_object_keys(p_args))<>3 or
  jsonb_typeof(p_args->'p_search') is distinct from 'string' or length(p_args->>'p_search')>160 or
  jsonb_typeof(p_args->'p_ids') not in ('array','null') then
  raise exception using errcode='22023',message='Invalid employee search';end if;
 term:=lower(btrim(p_args->>'p_search')); cursor_id:=(p_args->>'p_after')::uuid;
 if jsonb_typeof(p_args->'p_ids')='array' then
  if jsonb_array_length(p_args->'p_ids')>100 or term<>'' or cursor_id is not null then
   raise exception using errcode='22023',message='Invalid employee lookup';end if;
  select coalesce(array_agg(value::uuid),'{}') into ids from jsonb_array_elements_text(p_args->'p_ids');
 end if;
 select coalesce(jsonb_agg(jsonb_build_object('user_id',e.id,'username',e.email,'display_name',e.display_name,
  'status',e.status,'roles',e.roles,'last_changed_at',e.updated_at) order by e.id),'[]'::jsonb) into rows from (
  select a.id,a.display_name,a.status,a.roles,a.updated_at,c.email from public.admin_employees a
  join portal_identity_private.employee_contacts c on c.id=a.id
  join portal_identity_private.staff_actors s on s.id=a.id and s.employee_principal_id=a.id
  where case when ids is not null then a.id=any(ids) else a.status='active' and (cursor_id is null or a.id>cursor_id)
   and (term='' or strpos(lower(a.display_name),term)>0 or strpos(lower(c.email),term)>0) end
  order by a.id limit case when ids is null then 51 else 100 end
 ) e;
 result:=jsonb_build_object('hasMore',ids is null and jsonb_array_length(rows)>50);
 if ids is null then select coalesce(jsonb_agg(value order by ordinal),'[]'::jsonb) into rows from jsonb_array_elements(rows) with ordinality x(value,ordinal) where ordinal<=50;end if;
 return result||jsonb_build_object('items',rows);
end$$;
revoke all on function portal_identity_private.employee_access_directory_v2(jsonb)
 from public,anon,authenticated,doji_employee,doji_business,service_role,doji_identity_resolver,doji_employee_application;
do $upgrade$
declare signature text:='portal_identity_private.employee_access_rpc_v1(text,text,text,text,boolean,text,jsonb)';
 definition text:=pg_get_functiondef(signature::regprocedure);
 old_reason text:=$old$length(btrim(args->>'reason')) not between 10 and 1000$old$;
 new_reason text:=$new$(length(btrim(args->>'reason'))>1000 or (args->>'action' not in ('create-group','replace-members') and length(btrim(args->>'reason'))<10))$new$;
 old_names text:=$old$'employee_access_history_v1','employee_access_channels_v1')$old$;
 old_branch text:=$old$elsif p_name='employee_access_history_v1' then$old$;
begin
 if position(old_reason in definition)=0 or position(old_names in definition)=0 or position(old_branch in definition)=0 then raise exception 'Employee access definition drift';end if;
 definition:=replace(definition,old_reason,new_reason);
 definition:=replace(definition,old_names,$new$'employee_access_history_v1','employee_access_channels_v1','employee_access_directory_v2')$new$);
 definition:=replace(definition,old_branch,$new$elsif p_name='employee_access_directory_v2' then result:=portal_identity_private.employee_access_directory_v2(p_args);
  elsif p_name='employee_access_history_v1' then$new$);
 execute definition;
end$upgrade$;
commit;
