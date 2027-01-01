-- Disable capture and detach projection; retain observations and failure/recovery evidence.
begin;
set local lock_timeout='250ms';
set local statement_timeout='8s';
update server_health_private.settings set enabled=false;
drop trigger if exists zzzz_server_health_enrich on employee_health_snapshot_private.snapshot;
commit;
