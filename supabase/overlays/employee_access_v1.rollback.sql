-- Disable new admission/events; retain access outcomes, groups and audit receipts.
begin;
set local lock_timeout='2s';
update portal_identity_private.employee_access_settings set enabled=false where singleton;
commit;
