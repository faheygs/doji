-- Synthetic, offline fixture. All rows and simulated failures roll back.
begin;
create function pg_temp.check_progress(v boolean,label text) returns text language plpgsql as $$begin
 if v is distinct from true then raise exception 'FAIL: %',label;end if;return 'PASS: '||label;end$$;
create function pg_temp.capture_progress() returns boolean language sql as $$
 select public.capture_employee_health_snapshot_v1('ohrcupagdoilkwhecict',
 jsonb_build_object('healthy',true,'checked_at',clock_timestamp()))$$;
update employee_health_snapshot_private.settings set enabled=true,project_ref='ohrcupagdoilkwhecict';
select pg_temp.capture_progress();
select pg_temp.check_progress((select workflows#>>'{progress,status}'='disabled' from employee_health_snapshot_private.snapshot),'default off');
update platform_progress_private.settings set enabled=true;
update doji_readiness_private.settings set enabled=true;
select pg_temp.capture_progress();
select pg_temp.check_progress((select workflows#>>'{progress,cleanup,media,count}'='0' from employee_health_snapshot_private.snapshot),'empty queue is measured zero');
insert into public.media_objects_pending_delete(bucket_id,object_path,claimed_at) values
 ('post-media','synthetic/pending',null),('post-media','synthetic/held',null),('post-media','synthetic/leased',clock_timestamp());
insert into public.moderation_media_objects(bucket,object_path,original) values('post-media','synthetic/held','{}');
insert into public.account_deletion_cleanup(user_id,retry_at) values
 ('99830000-0000-4000-8000-000000000001',now()+interval '1 hour');
select pg_temp.capture_progress();
select pg_temp.check_progress((select workflows#>>'{progress,cleanup,media,held}'='1'
 and workflows#>>'{progress,cleanup,media,pending}'='1' and workflows#>>'{progress,cleanup,media,waiting}'='1'
 and workflows#>>'{progress,cleanup,accounts,waiting}'='1' from employee_health_snapshot_private.snapshot),'holds, pending checks, leases and backoff remain distinct');
insert into public.media_objects_pending_delete(bucket_id,object_path)
 select 'post-media','synthetic/bounded-'||n from generate_series(1,101)n;
select pg_temp.check_progress(platform_progress_private.cleanup_v1()#>>'{media,count}'='100'
 and platform_progress_private.cleanup_v1()#>>'{media,limited}'='true','queue reads bounded, not a fabricated exact total');
insert into public.challenges(id,title,description,type,poll_kind,category,difficulty) values
 ('99810000-0000-4000-8000-000000000001','Synthetic','Synthetic','poll','wyr','mental',1);
insert into public.poll_options(challenge_id,text,position) values
 ('99810000-0000-4000-8000-000000000001','A',0),('99810000-0000-4000-8000-000000000001','B',1);
insert into public.daily_events(id,challenge_id,fires_at,window_minutes) values
 ('99820000-0000-4000-8000-000000000001','99810000-0000-4000-8000-000000000001',now()+interval '1 hour',10);
select pg_temp.check_progress(platform_progress_private.readiness_v1()#>>'{next,phase}'='scheduled','next exact occurrence inspected');
update public.daily_events set fires_at=now()-interval '1 minute',activated_at=now()-interval '1 minute',closes_at=now()+interval '9 minutes'
 where id='99820000-0000-4000-8000-000000000001';
delete from public.posts where daily_event_id='99820000-0000-4000-8000-000000000001';
select pg_temp.check_progress(platform_progress_private.readiness_v1()#>>'{current,state}'='needs_attention','missing live card detected');
insert into public.posts(type,daily_event_id,is_community_poll,is_late,visibility) values
 ('poll_vote','99820000-0000-4000-8000-000000000001',true,false,'public');
select pg_temp.check_progress(platform_progress_private.readiness_v1()#>>'{current,state}'='checked','recovery uses corrected authoritative record');
savepoint healthy_readers;
create or replace function platform_progress_private.cleanup_v1() returns jsonb
 language plpgsql stable security definer set search_path='' as $$begin raise exception 'Synthetic unavailable';end$$;
select pg_temp.capture_progress();
select pg_temp.check_progress((select workflows#>>'{progress,cleanup,status}'='unavailable'
 and workflows#>>'{progress,readiness,status}'='ready' and delivery->>'healthy'='true'
 from employee_health_snapshot_private.snapshot),'failed cleanup read does not become zero or break other health');
rollback to healthy_readers;
select pg_temp.capture_progress();
select pg_temp.check_progress((select workflows#>>'{progress,cleanup,status}'='ready' from employee_health_snapshot_private.snapshot),'collection recovers without replaying a command');
alter table employee_health_snapshot_private.snapshot disable trigger platform_progress_enrich;
update employee_health_snapshot_private.snapshot set observed_at=now()-interval '4 minutes';
select pg_temp.check_progress(employee_health_snapshot_private.read_v1(false)->>'stale'='true','old source time remains stale on successful read');
alter table employee_health_snapshot_private.snapshot enable trigger platform_progress_enrich;
select pg_temp.capture_progress();
select pg_temp.check_progress(employee_health_snapshot_private.read_v1(false)->>'stale'='false','fresh observation recovers');
select pg_temp.check_progress(not exists(select 1 from pg_roles r where r.rolname in
 ('anon','authenticated','service_role','doji_employee','doji_employee_application','doji_business') and
 (has_schema_privilege(r.rolname,'platform_progress_private','usage') or
 has_function_privilege(r.rolname,'platform_progress_private.cleanup_v1()','execute'))),'no direct member, browser or service read grants');
select pg_temp.check_progress((select count(*)=104 from public.media_objects_pending_delete)
 and (select count(*)=1 from public.moderation_media_objects),'monitoring never deletes queued or held evidence');
rollback;
