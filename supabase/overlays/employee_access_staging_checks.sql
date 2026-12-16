-- Deployed-contract rehearsal with synthetic principals. Every change rolls back.
begin;
set local lock_timeout='2s';
set local statement_timeout='8s';
do $$<<access_test>>declare issuer text; audience text; target uuid:='12000000-0000-4000-8000-000020261601';
 owner_id uuid:='12000000-0000-4000-8000-000020261603'; group_id uuid:=gen_random_uuid();
 input jsonb; result jsonb; old_version timestamptz; claims text;
begin
 select r.issuer,r.audience into issuer,audience from portal_identity_private.realms r
  where r.realm='employee' and r.enabled and r.audience='client_01M51GRQJVKXFZ98RG21MK7J64';
 if audience is null then raise exception 'Staging realm required';end if;
 if not exists(select 1 from public.admin_employees where id=target and display_name='[STAGING TEST] Access reviewer A') then raise exception 'Synthetic fixture required';end if;
 if exists(select 1 from portal_identity_private.principals where id=owner_id) then raise exception 'Synthetic actor collision';end if;
 perform portal_identity_private.bind_identity('employee','user_syntheticaccess20261216Owner',owner_id,'Rolled-back Staging access bridge test');
 perform portal_identity_private.prepare_employee_actor_v1(owner_id,'Rolled-back test actor');
 perform portal_identity_private.set_principal_state(owner_id,1,'active','Rolled-back test actor');
 insert into public.admin_employees(id,display_name,status,roles) values(owner_id,'[STAGING TEST] Rolled-back actor','active',array['super_admin']);
 claims:=coalesce(current_setting('request.jwt.claims',true),'');
 select updated_at into old_version from public.admin_employees where id=target;
 input:=jsonb_build_object('action','replace','target',target,'expectedVersion',old_version,'roles',jsonb_build_array('business_reviewer'),
  'reason','Synthetic deployed access replacement check','requestId',gen_random_uuid());
 result:=portal_identity_private.employee_access_rpc_v1(issuer,audience,'user_syntheticaccess20261216Owner','session_syntheticaccess',true,'employee_access_command_v1',jsonb_build_object('p_input',input));
 if result->'after'->'roles'<>'["business_reviewer"]' then raise exception 'Old access was not replaced';end if;
 result:=portal_identity_private.employee_access_rpc_v1(issuer,audience,'user_syntheticaccess20261216Owner','session_syntheticaccess',true,'employee_access_command_v1',jsonb_build_object('p_input',input));
 if result->>'replayed'<>'true' then raise exception 'Identical retry failed';end if;
 begin
  perform portal_identity_private.employee_access_rpc_v1(issuer,audience,'user_syntheticaccess20261216Owner','session_syntheticaccess',true,'employee_access_command_v1',jsonb_build_object('p_input',input||jsonb_build_object('requestId',gen_random_uuid())));
  raise exception 'Stale edit admitted';
 exception when sqlstate 'PT409' then null;end;
 begin
  perform portal_identity_private.employee_access_rpc_v1(issuer,audience,'user_syntheticaccess20261216A','session_syntheticaccess',true,'employee_access_snapshot_v1','{}');
  raise exception 'Non-manager access admitted';
 exception when insufficient_privilege then null;end;
 result:=portal_identity_private.employee_access_rpc_v1(issuer,audience,'user_syntheticaccess20261216A','session_syntheticaccess',true,'employee_access_channels_v1','{}');
 if result<>jsonb_build_array('staff:access:'||target::text) then raise exception 'Channel scope mismatch';end if;
 input:=jsonb_build_object('action','create-group','target',group_id,'expectedRevision',null,'name','[STAGING TEST] Rolled-back group',
  'members',jsonb_build_array(target),'reason','Synthetic membership-only check','requestId',gen_random_uuid());
 perform portal_identity_private.employee_access_rpc_v1(issuer,audience,'user_syntheticaccess20261216Owner','session_syntheticaccess',true,'employee_access_command_v1',jsonb_build_object('p_input',input));
 if (select roles from public.admin_employees where id=target)<>array['business_reviewer'] then raise exception 'Membership changed access';end if;
 input:=input||jsonb_build_object('action','replace-members','expectedRevision',1,'members','[]'::jsonb,'requestId',gen_random_uuid());
 perform portal_identity_private.employee_access_rpc_v1(issuer,audience,'user_syntheticaccess20261216Owner','session_syntheticaccess',true,'employee_access_command_v1',jsonb_build_object('p_input',input));
 if exists(select 1 from portal_identity_private.employee_group_members m where m.group_id=access_test.group_id) then raise exception 'Membership removal failed';end if;
 select updated_at into old_version from public.admin_employees where id=target;
 input:=jsonb_build_object('action','disable','target',target,'expectedVersion',old_version,'roles','[]'::jsonb,
  'reason','Synthetic disable access check','requestId',gen_random_uuid());
 perform portal_identity_private.employee_access_rpc_v1(issuer,audience,'user_syntheticaccess20261216Owner','session_syntheticaccess',true,'employee_access_command_v1',jsonb_build_object('p_input',input));
 begin
  perform portal_identity_private.employee_access_rpc_v1(issuer,audience,'user_syntheticaccess20261216A','session_syntheticaccess',true,'employee_access_channels_v1','{}');
  raise exception 'Disabled access admitted';
 exception when insufficient_privilege then null;end;
 if coalesce(current_setting('request.jwt.claims',true),'')<>claims then raise exception 'Employee claims leaked';end if;
end$$;
rollback;
select true as deployed_contracts_passed;
