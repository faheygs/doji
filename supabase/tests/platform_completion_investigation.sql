-- Runs inside the existing rolled-back completion fixture, after savepoint healthy.
select pg_temp.check_completion(not exists(select 1 from pg_roles where rolname in
 ('anon','authenticated','service_role','doji_employee','doji_employee_application','doji_business') and
 (has_schema_privilege(rolname,'platform_completion_investigation_private','usage') or
 has_function_privilege(rolname,'platform_completion_investigation_private.sample_v1(timestamptz)','execute'))),'investigation private');
select pg_temp.check_completion(pg_temp.completion_capture()->'records' is null,'investigation defaults off');
update platform_completion_investigation_private.settings set enabled=true;
select pg_temp.check_completion(jsonb_array_length(pg_temp.completion_capture()->'records')=1,'exact record available');
select pg_temp.check_completion(pg_temp.completion_capture()#>>'{records,0,participant_id}'=(select participant::text from completion_fixture),'completion identity');
savepoint investigation_healthy;
update public.spark_ledger set delta=99 where ref_id=(select receipt from completion_fixture);
select pg_temp.completion_capture();
select pg_temp.check_completion((select reason='mismatch' and first_evidence#>>'{ledger,0,amount}'='99'
 and first_evidence->>'receipt_amount'='20' from platform_completion_investigation_private.incidents),'linked failure evidence');
select pg_temp.completion_capture();
select pg_temp.check_completion((select count(*)=1 from platform_completion_investigation_private.incidents),'repeat observations deduplicate');
select pg_temp.check_completion((select last_observed_at>=opened_at from platform_completion_investigation_private.incidents),'first failure preserved');
select pg_temp.check_completion(platform_completion_investigation_private.capture_v1('{}',now()-interval '4 minutes')->>'status'='unavailable','stale cannot recover');
select pg_temp.check_completion(platform_completion_investigation_private.capture_v1('{}',now()+interval '1 hour')->>'status'='unavailable','future cannot recover');
select pg_temp.check_completion(platform_completion_investigation_private.capture_v1('{}',
 (select observed_at from platform_completion_investigation_private.watermark))->>'status'='unavailable','replay fenced');
select platform_completion_investigation_private.capture_v1(jsonb_build_object('status','unavailable'),clock_timestamp());
select pg_temp.check_completion((select recovered_at is null from platform_completion_investigation_private.incidents),'read failure never recovery');
do $$declare reading jsonb;stamp timestamptz;begin
 reading:=pg_temp.completion_capture();stamp:=clock_timestamp();
 perform platform_completion_investigation_private.capture_v1(reading||jsonb_build_object(
  'event_id',gen_random_uuid(),'observed_at',stamp,'records','[]'::jsonb),stamp);
end$$;
select pg_temp.check_completion((select recovered_at is null from platform_completion_investigation_private.incidents limit 1),'new event never recovery');
update public.spark_ledger set delta=20 where ref_id=(select receipt from completion_fixture);
do $$declare reading jsonb;stamp timestamptz:=clock_timestamp();begin
 reading:=platform_completion_private.read_v1(stamp)||jsonb_build_object('limited',true);
 perform platform_completion_investigation_private.capture_v1(reading,stamp);
 perform pg_temp.check_completion((select recovered_at is null from platform_completion_investigation_private.incidents limit 1),'capped sample never recovery');
end$$;
select pg_temp.completion_capture();
select pg_temp.check_completion((select recovered_at is not null and first_evidence#>>'{ledger,0,amount}'='99'
 and recovery_evidence#>>'{ledger,0,amount}'='20' from platform_completion_investigation_private.incidents limit 1),'recovery retains both observations');
update public.spark_ledger set delta=99 where ref_id=(select receipt from completion_fixture);
select pg_temp.completion_capture();
select pg_temp.check_completion((select count(*)=2 from platform_completion_investigation_private.incidents),'recurrence is new history');
rollback to investigation_healthy;
delete from sparks_economy_v2_private.receipts where user_id=(select actor from completion_fixture);
select pg_temp.check_completion(pg_temp.completion_capture()#>>'{records,0,outcome}'='missing_receipt','missing receipt distinct');
rollback to investigation_healthy;
delete from public.spark_ledger where ref_id=(select receipt from completion_fixture);
select pg_temp.check_completion(pg_temp.completion_capture()#>>'{records,0,outcome}'='missing_ledger','missing ledger distinct');
rollback to investigation_healthy;
insert into public.spark_ledger(user_id,delta,balance_after,reason,ref_id)
 select actor,20,0,'challenge_complete',receipt from completion_fixture;
select pg_temp.check_completion(pg_temp.completion_capture()#>>'{records,0,outcome}'='duplicate','duplicates visible');
select pg_temp.check_completion(jsonb_array_length(pg_temp.completion_capture()#>'{records,0,ledger}')=2,'ledger bounded');
rollback to investigation_healthy;
update public.user_events set completed_at=null where id=(select participant from completion_fixture);
select pg_temp.check_completion(pg_temp.completion_capture()#>'{records,0,issues}' ? 'invalid_time','invalid time visible');
rollback to investigation_healthy;
update sparks_economy_v2_private.settings set enabled_from=null;
select pg_temp.check_completion(pg_temp.completion_capture()#>>'{records,0,outcome}'='unverified','unsupported policy remains unknown');
rollback to investigation_healthy;
update platform_completion_private.settings set contract_hash='drift';
select pg_temp.check_completion(pg_temp.completion_capture()->>'status'='unsupported','contract drift fail closed');
rollback to investigation_healthy;
-- Retained history is bounded in the employee snapshot, not deleted on overflow.
insert into platform_completion_investigation_private.incidents
 (event_id,participant_id,reason,opened_at,last_observed_at,first_evidence,last_evidence)
 select gen_random_uuid(),gen_random_uuid(),'missing_ledger',now(),now(),'{}','{}' from generate_series(1,26);
select pg_temp.completion_capture();
select pg_temp.check_completion((select jsonb_array_length(workflows#>'{completion_investigation,incidents}')=25
 and workflows#>>'{completion_investigation,limited}'='true' from employee_health_snapshot_private.snapshot),'history bounded and limit explicit');
-- Rollback keeps incidents and restores the exact original reader definition.
do $$declare original text;begin
 select original_read into original from platform_completion_investigation_private.settings;
 execute original;
 update platform_completion_investigation_private.settings set enabled=false;
 perform pg_temp.check_completion((select count(*)=26 from platform_completion_investigation_private.incidents),'history retained when disabled');
end$$;
rollback to investigation_healthy;
select 'PASS: linked evidence, failure/recovery, recurrence, read boundaries and bounded retained history';
rollback;
