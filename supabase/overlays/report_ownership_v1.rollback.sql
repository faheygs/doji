-- Disable the Dev UI first. Retain assignments, reasons, audit and replay receipts.
begin;
set local lock_timeout='2s';
set local statement_timeout='8s';
update report_ownership_private.settings set enabled=false where singleton;
commit;
