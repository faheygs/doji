-- Disable capture and detach projection; preserve observations and failure history.
begin;
set local lock_timeout='250ms';
update gateway_health_private.settings set enabled=false;
drop trigger if exists zzzz_gateway_health_enrich on employee_health_snapshot_private.snapshot;
revoke execute on function public.record_gateway_health_v1(text,jsonb) from service_role;
commit;
