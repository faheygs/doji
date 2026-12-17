-- Synthetic observation-only regression; no member actions or cleanup commands.
begin;
create function pg_temp.check_incident(v boolean,label text) returns text language plpgsql as $$begin
 if v is distinct from true then raise exception 'FAIL: %',label;end if;return 'PASS: '||label;end$$;
select pg_temp.check_incident((select not enabled from platform_incidents_private.settings),'default off');
update employee_health_snapshot_private.settings set enabled=true,project_ref='ohrcupagdoilkwhecict';
update platform_progress_private.settings set enabled=true;
update doji_readiness_private.settings set enabled=true;
update workflow_health_private.settings set observations_enabled=true;
create function pg_temp.capture_incident() returns boolean language sql as $$
 select public.capture_employee_health_snapshot_v1('ohrcupagdoilkwhecict',jsonb_build_object('healthy',true,'checked_at',clock_timestamp()))$$;
select pg_temp.capture_incident();
select pg_temp.check_incident((select workflows#>>'{progress,details,status}'='disabled' from employee_health_snapshot_private.snapshot),'capture gate closed');
update platform_incidents_private.settings set enabled=true;
select pg_temp.capture_incident();
select pg_temp.check_incident((select workflows#>>'{progress,details,status}'='ready' from employee_health_snapshot_private.snapshot),'existing cache carries details');
select pg_temp.check_incident((select count(*)=0 from platform_incidents_private.incidents),'no traffic/empty queues are not incidents');

-- Real failed receipt, then deferred receipt, then success. No fabricated worker execution.
select public.record_workflow_health_v1('maintenance','failed','post_media',10,'{}');
select pg_temp.capture_incident();
select pg_temp.check_incident((select workflows#>>'{progress,details,last_attempt,phase}'='post_media' from employee_health_snapshot_private.snapshot),'failed stage retained');
select pg_temp.check_incident((select count(*)=1 from platform_incidents_private.incidents where signal='cleanup_run' and ended_at is null),'failed attempt opens incident');
select public.record_workflow_health_v1('maintenance','deferred','queue_check',10,'{}');
select pg_temp.capture_incident();
select pg_temp.check_incident((select count(*)=1 from platform_incidents_private.incidents where signal='cleanup_run' and ended_at is null),'waiting does not claim recovery');
select public.record_workflow_health_v1('maintenance','succeeded','complete',10,'{}');
select pg_temp.capture_incident();
select pg_temp.check_incident((select count(*)=1 from platform_incidents_private.incidents where signal='cleanup_run' and ended_reason='recovered'),'new successful attempt confirms recovery');

do $$declare at timestamptz:=clock_timestamp();begin
 perform platform_incidents_private.observe_v1('current_doji',at,'failed','occurrence-a','invalid_poll_options');
 perform platform_incidents_private.observe_v1('current_doji',at+interval '1 millisecond','failed','occurrence-a','invalid_poll_options');
 if exists(select 1 from platform_incidents_private.incidents where signal='current_doji') then raise exception 'Transient opened incident';end if;
 perform platform_incidents_private.observe_v1('current_doji',at+interval '2 milliseconds','failed','occurrence-a','invalid_poll_options');
 perform platform_incidents_private.observe_v1('next_doji',at,'failed','occurrence-b','invalid_schedule',true);
 if (select count(*) from platform_incidents_private.incidents where ended_at is null)<>2 then raise exception 'Simultaneous incident lost';end if;
 perform platform_incidents_private.observe_v1('current_doji',at+interval '3 milliseconds','unknown',null,null);
 perform platform_incidents_private.observe_v1('current_doji',at,'passed','occurrence-a',null);
 if not exists(select 1 from platform_incidents_private.incidents where signal='current_doji' and ended_at is null) then raise exception 'Unknown/old read recovered';end if;
 perform platform_incidents_private.observe_v1('current_doji',at+interval '4 milliseconds','passed','occurrence-a',null);
 if not exists(select 1 from platform_incidents_private.incidents where signal='current_doji' and ended_reason='recovered') then raise exception 'Same occurrence recovery missing';end if;
 perform platform_incidents_private.observe_v1('next_doji',at+interval '5 milliseconds','passed','occurrence-c',null);
 if not exists(select 1 from platform_incidents_private.incidents where signal='next_doji' and ended_reason='superseded') then raise exception 'New occurrence falsely recovered old';end if;
 perform platform_incidents_private.observe_v1('cleanup_read',at,'failed',null,'cleanup_unavailable');
 perform platform_incidents_private.observe_v1('cleanup_read',at+interval '4 minutes','failed',null,'cleanup_unavailable');
 if (select streak from platform_incidents_private.latest where signal='cleanup_read')<>1 then raise exception 'Gap did not reset streak';end if;
end$$;
select 'PASS: independent incidents, three checks, stale/unknown fencing, recovery and supersession';

insert into public.media_objects_pending_delete(bucket_id,object_path,claimed_at) values
 ('post-media','synthetic/incident-held',null),('post-media','synthetic/incident-leased',clock_timestamp());
insert into public.moderation_media_objects(bucket,object_path,original) values('post-media','synthetic/incident-held','{}');
insert into public.account_deletion_cleanup(user_id,retry_at) values('99850000-0000-4000-8000-000000000001',clock_timestamp()+interval '1 hour');
select pg_temp.capture_incident();
select pg_temp.check_incident((select workflows#>>'{progress,details,media_wait_until}' is not null
 and workflows#>>'{progress,details,account_wait_until}' is not null from employee_health_snapshot_private.snapshot),'known lease/backoff expiry available');
select pg_temp.check_incident((select count(*)=2 from public.media_objects_pending_delete where object_path like 'synthetic/incident-%')
 and (select count(*)=1 from public.moderation_media_objects where object_path='synthetic/incident-held'),'queue and protected evidence unchanged');
select pg_temp.check_incident(not exists(select 1 from pg_roles r where r.rolname in
 ('anon','authenticated','service_role','doji_employee','doji_employee_application','doji_business') and
 (has_schema_privilege(r.rolname,'platform_incidents_private','usage') or
 has_function_privilege(r.rolname,'platform_incidents_private.capture_v1(jsonb,timestamptz)','execute'))),'private incident permissions');
savepoint working_capture;
create or replace function platform_incidents_private.capture_v1(p_progress jsonb,p_at timestamptz) returns jsonb
 language plpgsql security definer set search_path='' as $$begin raise exception 'Synthetic capture failure';end$$;
select pg_temp.capture_incident();
select pg_temp.check_incident((select workflows#>>'{progress,details,status}'='unavailable'
 and workflows#>>'{progress,cleanup,status}'='ready' from employee_health_snapshot_private.snapshot),'incident failure isolated from cleanup and delivery');
rollback to working_capture;
select pg_temp.capture_incident();
select pg_temp.check_incident((select workflows#>>'{progress,details,status}'='ready' from employee_health_snapshot_private.snapshot),'incident capture recovery');
select pg_temp.check_incident(platform_incidents_private.capture_v1('{}',clock_timestamp()-interval '4 minutes')->>'status'='unavailable','stale source cannot renew history');
rollback;
