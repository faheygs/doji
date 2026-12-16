-- Synthetic employee principals only; no WorkOS users, member accounts or mail.
-- The fake subjects cannot sign in through the real provider. Never use in production.
begin;
set local lock_timeout='2s';
set local statement_timeout='8s';
do $$declare n integer; target uuid; suffix text;
begin
 if not exists(select 1 from portal_identity_private.realms where realm='employee' and enabled
  and audience='client_01M51GRQJVKXFZ98RG21MK7J64') then raise exception 'Staging employee realm required';end if;
 if not exists(select 1 from portal_identity_private.employee_access_settings where enabled) then raise exception 'Access gate required';end if;
 for n in 1..2 loop
  suffix:=case when n=1 then 'A' else 'B' end;
  target:=('12000000-0000-4000-8000-00002026160'||n::text)::uuid;
  if exists(select 1 from portal_identity_private.principals where id=target) then raise exception 'Fixture already exists; do not overwrite';end if;
  perform portal_identity_private.bind_identity('employee','user_syntheticaccess20261216'||suffix,target,'Approved synthetic Staging access workflow test');
  perform portal_identity_private.prepare_employee_actor_v1(target,'Synthetic Staging access test attribution');
  perform portal_identity_private.set_principal_state(target,1,'active','Synthetic Staging access test activation');
  insert into public.admin_employees(id,display_name,status,roles)
   values(target,'[STAGING TEST] Access reviewer '||suffix,'active',array['operations']);
  insert into portal_identity_private.employee_contacts(id,email,verified_at)
   values(target,'access-'||lower(suffix)||'-20261216@example.invalid',now());
 end loop;
end$$;
commit;
