-- Detach only the new monitor. Retain all evidence for qualification/recovery.
begin;
set local lock_timeout='250ms';
set local statement_timeout='5s';
update request_investigation_private.settings set enabled=false;
drop trigger if exists zzzz_request_investigation_enrich on employee_health_snapshot_private.snapshot;
revoke execute on function public.record_request_investigation_v1(text,jsonb) from service_role;
commit;
