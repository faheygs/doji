-- Restore the public reader and ingestion exactly. Retain evidence and the submission-only
-- history filter so older clients never receive retained account events as submission failures.
begin;
set local lock_timeout='2s';
set local statement_timeout='8s';
do $$declare s account_monitoring_private.settings%rowtype;
begin
 if not exists(select 1 from employee_health_snapshot_private.settings where project_ref='ohrcupagdoilkwhecict')
 then raise exception 'Staging required';end if;
 select * into strict s from account_monitoring_private.settings where id for update;
 execute s.previous_read;execute s.previous_ingest;
 update account_monitoring_private.settings set enabled=false where id;
 if exists(select 1 from jsonb_array_elements(submission_reporting_private.read_v2()->'rows') r
  where r->>'phase' not in ('upload','submit','receipt','feed'))
 then raise exception 'Rollback exposed account events to submission history';end if;
end$$;
commit;
