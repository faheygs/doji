-- Historical UI fixtures for the owner-approved Staging account, not command acceptance.
-- Run only in project ohrcupagdoilkwhecict after verifying the dashboard project.
-- Default is a transactional rehearsal. Commit requires explicit fixture authorization.
begin;
set local lock_timeout='2s';
set local statement_timeout='15s';
do $fixture$
declare
 subject constant uuid := '3bd655c5-c7cb-4e56-b4ee-6849aab19d18';
 reporter constant uuid := '70199115-5f6d-48a1-9dc9-fc7ca584582b';
 reviewer constant uuid := 'a4462720-1c67-4db5-ab84-1270a1d937cb';
 anchor constant uuid := '4d08238b-595c-434c-8979-7d75364ba77d';
 profile_before text; anchor_before jsonb; triage_before jsonb;
 item record; report_key uuid; decision_key uuid; appeal_key uuid;
begin
 if (select count(*) from public.profiles where
  (id=subject and username='qa_atlas_021' and display_name='Test atlas 021') or
  (id=reporter and username='qa_atlas_001' and display_name='Test atlas 001'))<>2 then
  raise exception 'Exact Staging synthetic accounts required'; end if;
 if not exists(select 1 from public.reports where id=anchor and reported_user_id=subject
  and reporter_id=reporter and status='pending' and notes like '[STAGING TEST]%') then
  raise exception 'Exact unchanged Staging anchor required'; end if;
 if not exists(select 1 from public.admin_employees e join portal_identity_private.staff_actors a
  on a.id=e.id where e.id=reviewer and e.display_name='Gavin Fahey' and e.status='active') then
  raise exception 'Approved Staging reviewer missing'; end if;
 -- Fail closed instead of altering any delivery configuration or trigger.
 if exists(select 1 from vault.decrypted_secrets where name in ('doji_project_url','doji_cron_secret')
  and nullif(btrim(decrypted_secret),'') is not null) then
  raise exception 'Admin-email configuration must remain absent for this fixture'; end if;
 if (select count(*) from public.reports)<>1 or exists(select 1 from public.moderation_decisions)
  or exists(select 1 from public.moderation_appeals) or exists(select 1 from public.moderation_notices)
  or exists(select 1 from public.moderation_account_actions) then
  raise exception 'Expected pre-fixture baseline changed; do not replay'; end if;
 select md5(string_agg(to_jsonb(p)::text,'' order by p.id)) into profile_before
  from public.profiles p where id in (subject,reporter);
 select to_jsonb(r) into anchor_before from public.reports r where id=anchor;
 select to_jsonb(t) into triage_before from public.admin_report_triage t where report_id=anchor;

 for item in select * from (values
  (1,'2026-11-27T16:00:00Z'::timestamptz,'account','spam_scam','spam','dismissed',
   'no_violation','no_violation','none','active',null::text,
   'A promotional account was reported, but the review found an ordinary personal recommendation.',
   'The context did not establish spam. Closed without enforcement.'),
  (2,'2026-11-29T16:00:00Z'::timestamptz,'profile_photo','impersonation','impersonating_business','actioned',
   'remove_profile_photo','impersonation','level_1','active','upheld',
   'A historical test profile image appeared to represent an unrelated business.',
   'The image was misleading. The appeal did not establish authorization; the original decision was upheld.'),
  (3,'2026-12-01T16:00:00Z'::timestamptz,'profile_photo','privacy','image_used_without_permission','actioned',
   'remove_profile_photo','privacy','level_1','reversed','reversed',
   'A historical test profile image was reported as used without permission.',
   'Initial removal was reversed after the appeal established permission. Do not count it as a standing violation.')
 ) as cases(n,received,target,reason,detail,status,action,policy,severity,state,appeal,complaint,rationale)
 loop
  report_key:=('99340000-0000-4000-8000-'||lpad(item.n::text,12,'0'))::uuid;
  decision_key:=('99340000-0000-4000-8000-'||lpad((100+item.n)::text,12,'0'))::uuid;
  appeal_key:=('99340000-0000-4000-8000-'||lpad((200+item.n)::text,12,'0'))::uuid;
  insert into public.reports(id,reporter_id,reported_user_id,target_kind,reason,reason_detail,status,notes,created_at)
  values(report_key,reporter,subject,item.target,item.reason,item.detail,item.status,
   '[STAGING HISTORY FIXTURE] '||item.complaint||' Synthetic historical scenario; no real member or media involved.',item.received);
  insert into public.admin_report_triage(report_id,priority,assigned_to,assigned_at,resolved_at,resolved_by,updated_at)
  values(report_key,'normal',reviewer,item.received+interval '30 minutes',item.received+interval '2 hours',
   reviewer,item.received+interval '2 hours');
  insert into public.moderation_decisions(id,report_id,affected_user_id,content_kind,content_id,action,
   policy_code,severity,rationale,user_notice,appeal_eligible,state,original_payload,decided_by,decided_at,
   reversed_by,reversed_at,reversal_reason)
  values(decision_key,report_key,subject,item.target,subject,item.action,item.policy,item.severity,
   '[STAGING HISTORY FIXTURE] '||item.rationale,
   '[STAGING HISTORY FIXTURE] Historical decision text only; no notice was sent.',item.appeal is not null,
   item.state,'{"fixture":"report-history-2026-12-03","historical":true,"media_unavailable":true}',
   reviewer,item.received+interval '2 hours',case when item.state='reversed' then reviewer end,
   case when item.state='reversed' then item.received+interval '1 day 2 hours' end,
   case when item.state='reversed' then '[STAGING HISTORY FIXTURE] Permission established on appeal.' end);
  insert into public.admin_audit_log(actor_id,actor_role,action,entity_type,entity_id,reason,metadata)
  values(reviewer,'super_admin','report.history_fixture_seeded','report',report_key::text,
   '[STAGING HISTORY FIXTURE] Imported a linked historical scenario for owner-authorized UI testing. No enforcement executed.',
   jsonb_build_object('fixture','report-history-2026-12-03','decision_id',decision_key,'scenario',item.n));
  if item.appeal is not null then
   insert into public.moderation_appeals(id,decision_id,user_id,statement,status,submitted_at,reviewed_by,reviewed_at,review_reason)
   values(appeal_key,decision_key,subject,
    case when item.appeal='upheld' then '[STAGING HISTORY FIXTURE] I disagree that the image represents another business.'
     else '[STAGING HISTORY FIXTURE] I have permission to use the image; please reconsider the removal.' end,
    item.appeal,item.received+interval '1 day',reviewer,item.received+interval '1 day 2 hours',
    '[STAGING HISTORY FIXTURE] '||item.rationale);
  end if;
 end loop;
 if profile_before is distinct from (select md5(string_agg(to_jsonb(p)::text,'' order by p.id))
  from public.profiles p where id in (subject,reporter)) or
  anchor_before is distinct from (select to_jsonb(r) from public.reports r where id=anchor) or
  triage_before is distinct from (select to_jsonb(t) from public.admin_report_triage t where report_id=anchor) then
  raise exception 'Fixture changed an existing profile or anchor'; end if;
 if exists(select 1 from public.moderation_notices) or exists(select 1 from public.moderation_account_actions) then
  raise exception 'Fixture unexpectedly created a notice or account consequence'; end if;
 if exists(select 1 from net.http_request_queue where url like '%/functions/v1/send-admin-email') then
  raise exception 'Unexpected admin email request; rollback required'; end if;
 if (select count(*) from public.reports)<>4 or (select count(*) from public.moderation_decisions)<>3
  or (select count(*) from public.moderation_appeals)<>2 then raise exception 'Fixture count mismatch'; end if;
end
$fixture$;
select ref.reference,r.status,d.action,d.state decision_state,a.status appeal_status
from public.reports r join public.moderation_decisions d on d.report_id=r.id
left join public.moderation_appeals a on a.decision_id=d.id
join portal_reference_private.records ref on ref.kind='report' and ref.record_id=r.id
where r.id in ('99340000-0000-4000-8000-000000000001','99340000-0000-4000-8000-000000000002','99340000-0000-4000-8000-000000000003')
order by r.created_at;
rollback;
