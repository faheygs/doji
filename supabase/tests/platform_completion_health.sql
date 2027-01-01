-- Synthetic fixture; all changes, injected failures and rewards roll back.
begin;
set local statement_timeout='8s';
create function pg_temp.check_completion(v boolean,label text) returns void language plpgsql as $$begin
 if v is distinct from true then raise exception 'FAIL: %',label;end if;end$$;
create function pg_temp.completion_capture() returns jsonb language plpgsql as $$begin
 perform public.capture_employee_health_snapshot_v1('ohrcupagdoilkwhecict',
  jsonb_build_object('healthy',true,'checked_at',clock_timestamp()));
 return (select workflows->'completion' from employee_health_snapshot_private.snapshot);
end$$;
update employee_health_snapshot_private.settings set enabled=true,project_ref='ohrcupagdoilkwhecict';
select pg_temp.check_completion(pg_temp.completion_capture()->>'status'='disabled','default off');
update platform_completion_private.settings set enabled=true;
select pg_temp.check_completion(not exists(select 1 from pg_roles where rolname in
 ('anon','authenticated','service_role','doji_employee','doji_employee_application','doji_business') and
 (has_schema_privilege(rolname,'platform_completion_private','usage') or
 has_function_privilege(rolname,'platform_completion_private.read_v1(timestamptz)','execute'))),'private read boundary');
create temporary table completion_fixture(actor uuid,event uuid,participant uuid,receipt text);
do $$declare actor uuid:=gen_random_uuid();event uuid:=gen_random_uuid();challenge uuid:=gen_random_uuid();
 participant uuid:=gen_random_uuid();data jsonb;before_balance integer;
begin
 insert into auth.users(id,aud,role,email,email_confirmed_at,raw_user_meta_data)
 values(actor,'authenticated','authenticated',actor||'@test.invalid',now(),jsonb_build_object(
 'terms_version','2026-08-20','privacy_version','2026-08-20','terms_accepted_at',now(),'privacy_accepted_at',now()));
 insert into public.profiles(id,username,display_name,created_at)
 values(actor,'completion_health_owner','Synthetic monitoring test',now()-interval '7 days');
 update sparks_economy_v2_private.settings set enabled_from=now()-interval '1 hour';
 insert into public.challenges(id,title,description,type,category,difficulty)
 values(challenge,'Synthetic health check','Rolled back','photo','creative',1);
 insert into public.daily_events(id,challenge_id,fires_at,activated_at,closes_at,window_minutes)
 values(event,challenge,clock_timestamp()-interval '1 second',clock_timestamp()-interval '1 second',now()+interval '10 minutes',10);
 insert into public.user_events(id,user_id,daily_event_id,status,expires_at)
 values(participant,actor,event,'pending',now()+interval '10 minutes');
 data:=pg_temp.completion_capture();
 perform pg_temp.check_completion(data->>'checked'='0','pending is not completed');
 insert into public.posts(user_event_id,user_id,daily_event_id,type,visibility,caption)
 values(participant,actor,event,'photo','public','Synthetic monitoring fixture');
 update public.user_events set status='completed',completed_at=clock_timestamp() where id=participant;
 insert into completion_fixture values(actor,event,participant,'economy_v2:completion:'||participant);
 data:=pg_temp.completion_capture();
 perform pg_temp.check_completion(data->>'checked'='1' and data->>'matched'='1' and data->>'sparks'='20','server completion and reward agree');
 select sparks into before_balance from public.profiles where id=actor;
 perform pg_temp.completion_capture();
 perform pg_temp.check_completion((select sparks=before_balance from public.profiles where id=actor),'monitor never changes balance');
 -- Spending and absent/deleted media are not missing completion rewards.
 delete from public.posts where user_event_id=participant;
 perform public.spend_sparks(actor,1,'purchase',null);
 perform pg_temp.check_completion(pg_temp.completion_capture()->>'matched'='1','spending and absent content do not invalidate receipts');
end$$;
savepoint healthy;
update public.spark_ledger set delta=99 where ref_id=(select receipt from completion_fixture);
select pg_temp.check_completion(pg_temp.completion_capture()->>'mismatched'='1','wrong award detected');
select pg_temp.check_completion((pg_temp.completion_capture()->>'failed_at') is not null,'failure time recorded');
update public.spark_ledger set delta=20 where ref_id=(select receipt from completion_fixture);
select pg_temp.check_completion((pg_temp.completion_capture()->>'recovered_at') is not null,'same occurrence recovery confirmed');
rollback to healthy;
delete from public.spark_ledger where ref_id=(select receipt from completion_fixture);
select pg_temp.check_completion(pg_temp.completion_capture()->>'missing'='1','missing ledger detected');
rollback to healthy;
insert into public.spark_ledger(user_id,delta,balance_after,reason,ref_id)
 select actor,20,0,'challenge_complete',receipt from completion_fixture;
select pg_temp.check_completion(pg_temp.completion_capture()->>'duplicate'='1','duplicate reward detected');
rollback to healthy;
delete from sparks_economy_v2_private.receipts where user_id=(select actor from completion_fixture);
select pg_temp.check_completion(pg_temp.completion_capture()->>'missing'='1','missing receipt needs review');
update public.profiles set is_demo_account=true where id=(select actor from completion_fixture);
select pg_temp.check_completion(pg_temp.completion_capture()->>'unverified'='1','unknown historical eligibility not invented');
rollback to healthy;
update public.user_events set completed_at=null where id=(select participant from completion_fixture);
select pg_temp.check_completion(pg_temp.completion_capture()->>'invalid'='1','invalid completion timestamp detected');
rollback to healthy;
update sparks_economy_v2_private.settings set enabled_from=null;
select pg_temp.check_completion(pg_temp.completion_capture()->>'policy'='not_covered','disabled policy is not a reward failure');
rollback to healthy;
update public.user_events set buy_in_at=now() where id=(select participant from completion_fixture);
update sparks_economy_v2_private.receipts set amount=5 where user_id=(select actor from completion_fixture) and kind='completion';
update public.spark_ledger set delta=5 where ref_id=(select receipt from completion_fixture);
select pg_temp.check_completion(pg_temp.completion_capture()->>'sparks'='5','paid completion is checked against five, not speed reward');
rollback to healthy;
update platform_completion_private.settings set contract_hash='changed';
select pg_temp.check_completion(pg_temp.completion_capture()->>'status'='unsupported','policy drift is not healthy');
rollback to healthy;
create or replace function platform_completion_private.read_v1(p_at timestamptz) returns jsonb
 language plpgsql stable security definer set search_path='' as $$begin raise exception 'synthetic failure';end$$;
select pg_temp.check_completion(pg_temp.completion_capture()->>'status'='unavailable','failed read isolated');
select pg_temp.check_completion((select delivery->>'available'='true' from employee_health_snapshot_private.snapshot),'other health preserved');
rollback to healthy;
create or replace function platform_completion_private.read_v1(p_at timestamptz) returns jsonb
 language plpgsql stable security definer set search_path='' as $$begin raise exception using errcode='57014',message='synthetic timeout';end$$;
select pg_temp.check_completion(pg_temp.completion_capture()->>'status'='unavailable','timeout isolated');
rollback to healthy;
select pg_temp.check_completion(pg_temp.completion_capture()->>'matched'='1','read recovers');
update employee_health_snapshot_private.snapshot set observed_at=now()-interval '4 minutes';
select pg_temp.check_completion(employee_health_snapshot_private.read_v1(false)->>'stale'='true','stale source stays stale');
select pg_temp.completion_capture();
select pg_temp.check_completion(employee_health_snapshot_private.read_v1(false)->>'stale'='false','fresh capture recovers');
do $$declare actor uuid;event uuid:=(select f.event from completion_fixture f);data jsonb;begin
 for n in 1..100 loop
  actor:=gen_random_uuid();
  insert into auth.users(id,aud,role,email,email_confirmed_at,raw_user_meta_data)
  values(actor,'authenticated','authenticated',actor||'@test.invalid',now(),jsonb_build_object(
   'terms_version','2026-08-20','privacy_version','2026-08-20','terms_accepted_at',now(),'privacy_accepted_at',now()));
  -- Random hexadecimal names can accidentally match the unchanged UGC filter.
  insert into public.profiles(id,username,display_name) values(actor,'completion_health_'||n,'Synthetic bounded read');
  insert into public.user_events(user_id,daily_event_id,status,completed_at,expires_at)
  values(actor,event,'completed',clock_timestamp(),now()+interval '10 minutes');
 end loop;
 data:=pg_temp.completion_capture();
 perform pg_temp.check_completion(data->>'checked'='100' and data->>'limited'='true','sample stops at 100 with overflow sentinel');
end$$;
rollback to healthy;
select 'PASS: completion/reward consistency, failure/recovery, stale data, privacy and no reward writes';
rollback;
