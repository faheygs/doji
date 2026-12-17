-- Synthetic metadata only. All fixtures, source failures and recovery roll back.
begin;
create function pg_temp.check_hold(v boolean,label text) returns text language plpgsql as $$begin
 if v is distinct from true then raise exception 'FAIL: %',label;end if;return 'PASS: '||label;end$$;
update employee_health_snapshot_private.settings set enabled=true,project_ref='ohrcupagdoilkwhecict';
update platform_progress_private.settings set enabled=true;
update platform_incidents_private.settings set enabled=true;
create temp table hold_baseline on commit drop as select
 platform_progress_private.cleanup_v1()->'media' as media,
 platform_incidents_private.capture_v1(jsonb_build_object('cleanup',platform_progress_private.cleanup_v1()),clock_timestamp())->>'media_wait_until' as wait_until,
 (select count(*) from report_evidence_private.assets) as assets;
select pg_temp.check_hold((select (media->>'count')::integer<90 from hold_baseline),'fixture fits bounded sample');
insert into auth.users(id,aud,role,email,email_confirmed_at,raw_user_meta_data)
 values('99860000-0000-4000-8000-000000000001','authenticated','authenticated','cleanup-holds@test.invalid',now(),
 jsonb_build_object('terms_version','2026-08-20','privacy_version','2026-08-20','terms_accepted_at',now(),'privacy_accepted_at',now()));
insert into public.profiles(id,username,display_name,timezone)
 values('99860000-0000-4000-8000-000000000001','cleanup_holds_fixture','Synthetic cleanup fixture','America/Denver');
insert into public.reports(id,reporter_id,reported_user_id,target_kind,reason,reason_detail,notes)
 select ('99860000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,
 '99860000-0000-4000-8000-000000000001','99860000-0000-4000-8000-000000000001',
 'post','other','other','Synthetic cleanup hold regression' from generate_series(2,4)n;
insert into report_evidence_private.snapshots(report_id,target_kind,target_id,evidence,context)
 select id,'post',id,'{}','{}' from public.reports where id in
 ('99860000-0000-4000-8000-000000000002','99860000-0000-4000-8000-000000000003','99860000-0000-4000-8000-000000000004');
insert into report_evidence_private.assets(report_id,slot,bucket,object_path,original,gap) values
 ('99860000-0000-4000-8000-000000000002','photo','post-media','synthetic/report-only','{}',null),
 ('99860000-0000-4000-8000-000000000003','photo','post-media','synthetic/both','{}',null),
 ('99860000-0000-4000-8000-000000000004','photo','post-media','synthetic/gap',null,'object_missing');
insert into public.moderation_media_objects(bucket,object_path,original) values
 ('post-media','synthetic/both','{}'),('post-media','synthetic/moderation-only','{}');
insert into public.media_objects_pending_delete(bucket_id,object_path,claimed_at) values
 ('post-media','synthetic/report-only',now()),('post-media','synthetic/both',now()),
 ('post-media','synthetic/moderation-only',null),('post-media','synthetic/gap',null),
 ('post-media','synthetic/pending',null),('post-media','synthetic/waiting',now()+interval '2 minutes');
select pg_temp.check_hold((select
 (platform_progress_private.cleanup_v1()#>>'{media,count}')::integer=(media->>'count')::integer+6
 and (platform_progress_private.cleanup_v1()#>>'{media,held}')::integer=(media->>'held')::integer+3
 and (platform_progress_private.cleanup_v1()#>>'{media,waiting}')::integer=(media->>'waiting')::integer+1
 and (platform_progress_private.cleanup_v1()#>>'{media,pending}')::integer=(media->>'pending')::integer+2 from hold_baseline),
 'report-only, moderation-only, overlap, missing original, pending and active claim classified');
select public.capture_employee_health_snapshot_v1('ohrcupagdoilkwhecict',jsonb_build_object('healthy',true,'checked_at',clock_timestamp()));
select pg_temp.check_hold((select (workflows#>>'{progress,details,media_wait_until}')::timestamptz=least(wait_until::timestamptz,now()+interval '12 minutes')
 from employee_health_snapshot_private.snapshot cross join hold_baseline),'held claim does not invent an earlier retry');
update public.media_objects_pending_delete set claimed_at=now()-interval '11 minutes' where object_path='synthetic/waiting';
select pg_temp.check_hold((select (platform_progress_private.cleanup_v1()#>>'{media,pending}')::integer=(media->>'pending')::integer+3 from hold_baseline),'expired claim becomes awaiting checks, not completed');
select pg_temp.check_hold((select (platform_incidents_private.capture_v1(jsonb_build_object('cleanup',platform_progress_private.cleanup_v1()),clock_timestamp())->>'media_wait_until')::timestamptz
 is not distinct from wait_until::timestamptz from hold_baseline), 'held claims add no retry time');
select pg_temp.check_hold(not exists(select 1 from pg_roles r where r.rolname in
 ('anon','authenticated','service_role','doji_employee','doji_employee_application','doji_business') and
 (has_schema_privilege(r.rolname,'platform_cleanup_holds_private','usage') or
 has_function_privilege(r.rolname,'platform_progress_private.cleanup_v1()','execute') or
 has_function_privilege(r.rolname,'platform_incidents_private.capture_v1(jsonb,timestamptz)','execute'))),'no new caller grants');
savepoint healthy_hold_reader;
create or replace function report_evidence_private.held(p_bucket text,p_path text) returns boolean
 language plpgsql stable security definer set search_path='' as $$begin raise exception 'Synthetic hold read failure';end$$;
select public.capture_employee_health_snapshot_v1('ohrcupagdoilkwhecict',jsonb_build_object('healthy',true,'checked_at',clock_timestamp()));
select pg_temp.check_hold((select workflows#>>'{progress,cleanup,status}'='unavailable' and delivery->>'healthy'='true'
 from employee_health_snapshot_private.snapshot),'failed hold read is unavailable, not unprotected or zero');
rollback to healthy_hold_reader;
select public.capture_employee_health_snapshot_v1('ohrcupagdoilkwhecict',jsonb_build_object('healthy',true,'checked_at',clock_timestamp()));
select pg_temp.check_hold((select (workflows#>>'{progress,cleanup,media,held}')::integer=(media->>'held')::integer+3
 from employee_health_snapshot_private.snapshot cross join hold_baseline),'hold reading recovers');
select pg_temp.check_hold((select (select count(*) from public.media_objects_pending_delete)=(media->>'count')::integer+6
 and (select count(*) from report_evidence_private.assets)=assets+3 from hold_baseline),'monitoring preserves queue and evidence');
insert into public.media_objects_pending_delete(bucket_id,object_path)
 select 'post-media','synthetic/hold-bound-'||n from generate_series(1,101)n;
select pg_temp.check_hold(platform_progress_private.cleanup_v1()#>>'{media,count}'='100'
 and platform_progress_private.cleanup_v1()#>>'{media,limited}'='true','corrected read remains bounded');
rollback;
