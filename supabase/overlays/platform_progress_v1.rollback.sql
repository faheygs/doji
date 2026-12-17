-- Stop added collection and remove its cache hook; preserve observations and all evidence.
begin;
set local lock_timeout='2s';
set local statement_timeout='8s';
update platform_progress_private.settings set enabled=false where id;
drop trigger if exists platform_progress_enrich on employee_health_snapshot_private.snapshot;
commit;
