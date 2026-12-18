-- Restore the captured monitoring reader; preserve all investigation history.
begin;
set local lock_timeout='250ms';
set local statement_timeout='8s';
do $$declare saved platform_completion_investigation_private.settings;begin
 select * into strict saved from platform_completion_investigation_private.settings where id;
 if pg_get_functiondef('platform_completion_private.read_v1(timestamptz)'::regprocedure)<>saved.installed_read
  then raise exception 'Investigation reader changed; inspect before rollback';end if;
 execute saved.original_read;
end$$;
update platform_completion_investigation_private.settings set enabled=false;
drop trigger zzzz_completion_investigation on employee_health_snapshot_private.snapshot;
commit;
