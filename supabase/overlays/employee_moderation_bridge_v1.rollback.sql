-- Retaining rollback: close admission without erasing workflow data or receipts.
begin;
set local lock_timeout='2s';
set local statement_timeout='8s';
update portal_identity_private.employee_moderation_settings set enabled=false where singleton;
revoke execute on function portal_identity_private.employee_moderation_rpc_v1(text,text,text,text,boolean,text,jsonb)
 from doji_employee_application;
commit;
