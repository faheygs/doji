-- Owner-authorized synthetic assignment walkthrough; Staging ohrcupagdoilkwhecict only.
-- Default rehearsal rolls back. Inspect the project and result before committing.
begin;
set local lock_timeout = '2s';
set local statement_timeout = '15s';
do $fixture$
declare
  reporter constant uuid := '70199115-5f6d-48a1-9dc9-fc7ca584582b';
  subject constant uuid := '3bd655c5-c7cb-4e56-b4ee-6849aab19d18';
  reviewer constant uuid := 'a4462720-1c67-4db5-ab84-1270a1d937cb';
  profile_before text;
  reports_before bigint;
  notices_before bigint;
  decisions_before bigint;
  item record;
begin
  if (select count(*) from public.profiles where
    (id=reporter and username='qa_atlas_001' and display_name='Test atlas 001') or
    (id=subject and username='qa_atlas_021' and display_name='Test atlas 021')) <> 2 then
    raise exception 'Exact Staging synthetic accounts required';
  end if;
  if not exists(select 1 from public.admin_employees where id=reviewer
    and display_name='Gavin Fahey' and status='active') then
    raise exception 'Expected Staging reviewer missing';
  end if;
  if exists(select 1 from vault.decrypted_secrets where name in ('doji_project_url','doji_cron_secret')
    and nullif(btrim(decrypted_secret),'') is not null) then
    raise exception 'Fixture requires absent admin-email configuration';
  end if;
  if exists(select 1 from public.reports where id in
    ('99350000-0000-4000-8000-000000000001','99350000-0000-4000-8000-000000000002')) then
    raise exception 'Fixtures already exist; do not replay';
  end if;
  select md5(string_agg(to_jsonb(p)::text,'' order by p.id)) into profile_before
    from public.profiles p where id in (reporter,subject);
  select count(*) into reports_before from public.reports;
  select count(*) into notices_before from public.moderation_notices;
  select count(*) into decisions_before from public.moderation_decisions;
  for item in select * from (values
    ('99350000-0000-4000-8000-000000000001'::uuid,
      '[STAGING TEST] Owner assignment walkthrough. Leave this report unassigned for Gavin to test blank-assignee validation, Assign to me, and saving. Synthetic account allegedly sends repeated promotional messages; no real member is involved.'),
    ('99350000-0000-4000-8000-000000000002'::uuid,
      '[STAGING TEST] Connected workflow verification. Separate synthetic report for testing assignment, action validation and activity without consuming Gavin''s unassigned walkthrough. No real member is involved.')
  ) as cases(id,complaint) loop
    insert into public.reports(id,reporter_id,reported_user_id,target_kind,reason,reason_detail,status,notes)
      values(item.id,reporter,subject,'account','spam_scam','spam','pending',item.complaint);
    insert into public.admin_report_triage(report_id,priority) values(item.id,'normal');
    insert into public.admin_audit_log(actor_id,actor_role,action,entity_type,entity_id,reason,metadata)
      values(reviewer,'super_admin','report.test_fixture_created','report',item.id::text,
        'Owner-approved Staging-only assignment walkthrough. No moderation decision or delivery.',
        '{"fixture":"report-assignment-2026-12-05","synthetic":true}');
  end loop;
  if profile_before is distinct from (select md5(string_agg(to_jsonb(p)::text,'' order by p.id))
    from public.profiles p where id in (reporter,subject)) then
    raise exception 'Fixture changed a member profile';
  end if;
  if (select count(*) from public.reports) <> reports_before+2
    or (select count(*) from public.moderation_notices) <> notices_before
    or (select count(*) from public.moderation_decisions) <> decisions_before
    or exists(select 1 from public.admin_report_triage where report_id in
      ('99350000-0000-4000-8000-000000000001','99350000-0000-4000-8000-000000000002')
      and assigned_to is not null)
    or exists(select 1 from net.http_request_queue where url like '%/functions/v1/send-admin-email') then
    raise exception 'Fixture postcondition failed';
  end if;
end
$fixture$;
select ref.reference, r.id, r.status, t.assigned_to
from public.reports r join public.admin_report_triage t on t.report_id=r.id
join portal_reference_private.records ref on ref.kind='report' and ref.record_id=r.id
where r.id in ('99350000-0000-4000-8000-000000000001','99350000-0000-4000-8000-000000000002')
order by r.id;
rollback;
