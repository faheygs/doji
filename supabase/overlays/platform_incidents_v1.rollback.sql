-- Retain all incident evidence and original monitoring; remove only this producer.
begin;
set local lock_timeout='2s';
set local statement_timeout='8s';
update platform_incidents_private.settings set enabled=false;
drop trigger if exists zz_platform_incidents_enrich on employee_health_snapshot_private.snapshot;
commit;
