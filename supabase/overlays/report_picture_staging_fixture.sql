-- Owner-uploaded harmless Staging photo; no media copy, post mutation or enforcement.
-- Only project ohrcupagdoilkwhecict. Default rehearsal; never replay after commit.
begin;
set local lock_timeout='2s';
set local statement_timeout='15s';
do $fixture$
declare
  post_key constant uuid := '1168b30d-a4b2-4369-a9ca-c8bea0ea21b3';
  report_key constant uuid := '99350000-0000-4000-8000-000000000003';
  reporter constant uuid := '70199115-5f6d-48a1-9dc9-fc7ca584582b';
  subject constant uuid := '37ab85fc-f46a-4066-b207-1728ae4397eb';
  post_before jsonb;
  notices_before bigint;
begin
  if not exists(select 1 from public.profiles where id=reporter and username='qa_atlas_001')
    or not exists(select 1 from public.profiles where id=subject and username='iphonetest1') then
    raise exception 'Exact Staging test identities required';
  end if;
  select to_jsonb(p) into post_before from public.posts p
    where p.id=post_key and p.user_id=subject and p.moderation_status='visible'
    and p.created_at='2026-12-05T17:28:45.762043Z'
    and exists(select 1 from storage.objects o where o.bucket_id='post-media'
      and o.name=public.public_storage_object_path(p.photo_url,'post-media'));
  if post_before is null then raise exception 'Owner-approved stored picture required'; end if;
  if exists(select 1 from public.reports where id=report_key) then
    raise exception 'Fixture already exists; do not replay';
  end if;
  if exists(select 1 from vault.decrypted_secrets where name in ('doji_project_url','doji_cron_secret')
    and nullif(btrim(decrypted_secret),'') is not null) then
    raise exception 'Fixture requires absent admin-email configuration';
  end if;
  select count(*) into notices_before from public.moderation_notices;
  insert into public.reports(id,reporter_id,reported_user_id,post_id,target_kind,reason,reason_detail,status,notes)
    values(report_key,reporter,subject,post_key,'post','other','other','pending',
      '[STAGING TEST] Picture-report walkthrough using the harmless photo uploaded by @iphonetest1. Inspect the current picture, reporter context and assignment flow. This is a test complaint only, not an allegation about a real member.');
  insert into public.admin_report_triage(report_id,priority) values(report_key,'normal');
  insert into public.admin_audit_log(actor_id,actor_role,action,entity_type,entity_id,reason,metadata)
    values('a4462720-1c67-4db5-ab84-1270a1d937cb','super_admin','report.test_fixture_created','report',report_key::text,
      'Owner-approved Staging picture report. Existing uploaded test photo is unchanged; no enforcement.',
      jsonb_build_object('fixture','report-picture-2026-12-05','post_id',post_key));
  if post_before is distinct from (select to_jsonb(p) from public.posts p where p.id=post_key)
    or (select count(*) from public.moderation_notices) <> notices_before
    or exists(select 1 from net.http_request_queue where url like '%/functions/v1/send-admin-email')
    or exists(select 1 from public.admin_report_triage where report_id=report_key and assigned_to is not null) then
    raise exception 'Picture fixture postcondition failed';
  end if;
end
$fixture$;
select ref.reference,r.id,r.target_kind,r.status,t.assigned_to
from public.reports r join public.admin_report_triage t on t.report_id=r.id
join portal_reference_private.records ref on ref.kind='report' and ref.record_id=r.id
where r.id='99350000-0000-4000-8000-000000000003';
rollback;
