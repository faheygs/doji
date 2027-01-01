begin;
set local lock_timeout='2s';
set local statement_timeout='8s';
update portal_identity_private.employee_people_settings set enabled=false where singleton;
revoke all on function portal_identity_private.employee_people_rpc_v1(text,text,text,text,boolean,text,jsonb) from doji_employee_application;
drop trigger if exists employee_people_work_hint on portal_identity_private.employee_work_records;
drop trigger if exists employee_people_identity_hint on public.admin_employees;
drop trigger if exists employee_people_contact_hint on portal_identity_private.employee_contacts;
-- Keep work records, onboarding records, accounts, audit receipts and queued hints intact.
commit;
