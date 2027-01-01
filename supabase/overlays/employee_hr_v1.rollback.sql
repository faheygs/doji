-- Retain HR records and receipts. Restore the captured employee runtime separately.
begin;
set local lock_timeout='2s';
set local statement_timeout='8s';
update portal_identity_private.employee_hr_settings set enabled=false where singleton;
revoke execute on function portal_identity_private.employee_hr_rpc_v1(text,text,text,text,boolean,text,jsonb) from doji_employee_application;
commit;
