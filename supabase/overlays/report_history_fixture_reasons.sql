-- Owner-authorized synthetic fixture correction, Staging ohrcupagdoilkwhecict only.
-- Defaults to rehearsal. Retaining inverse: SET LOCAL doji.history_fixture_restore='on'
-- before the DO block. Commit either direction only with explicit authorization.
begin;
set local lock_timeout='2s';
set local statement_timeout='15s';
do $fixture$
declare
 restore boolean:=coalesce(current_setting('doji.history_fixture_restore',true),'off')='on';
 subject constant uuid:='3bd655c5-c7cb-4e56-b4ee-6849aab19d18';
 reporter constant uuid:='70199115-5f6d-48a1-9dc9-fc7ca584582b';
 reviewer constant uuid:='a4462720-1c67-4db5-ab84-1270a1d937cb';
 prefix constant text:='[STAGING HISTORY FIXTURE] ';
 d public.moderation_decisions%rowtype; a public.moderation_appeals%rowtype;
 item record; preserved jsonb; expected_decision text; expected_appeal text;
 next_decision text; next_appeal text; decision_id uuid; appeal_id uuid; report_id uuid;
begin
 if (select count(*) from public.profiles where
  (id=subject and username='qa_atlas_021' and display_name='Test atlas 021') or
  (id=reporter and username='qa_atlas_001' and display_name='Test atlas 001'))<>2 then
  raise exception 'Exact synthetic Staging identities required';end if;
 if (select count(*) from public.reports)<>4 or (select count(*) from public.moderation_decisions)<>3
  or (select count(*) from public.moderation_appeals)<>2 then
  raise exception 'Fixture baseline changed; review before continuing';end if;
 select jsonb_build_array(
  (select jsonb_agg(to_jsonb(p) order by p.id) from public.profiles p where id in(subject,reporter)),
  (select jsonb_agg(to_jsonb(r) order by r.id) from public.reports r),
  (select jsonb_agg(to_jsonb(t) order by t.report_id) from public.admin_report_triage t)) into preserved;
 for item in select * from (values
  (2,'active','upheld',
   'The image was misleading. The appeal did not establish authorization; the original decision was upheld.',
   'The test profile image used another business''s branding and presented the account as that business. No affiliation or permission was recorded at initial review, so the image was removed for impersonation.',
   'The appellant disputed the interpretation but supplied no evidence of affiliation or permission. The reported image remained misleading under the impersonation policy, so the removal was upheld.'),
  (3,'reversed','reversed',
   'Initial removal was reversed after the appeal established permission. Do not count it as a standing violation.',
   'The reporter said the test profile image was used without permission. At initial review, no consent evidence was available, so the image was removed under the privacy policy.',
   'The appeal supplied permission covering use of the image. This new information resolved the original consent concern, so the removal was overturned and is not a standing violation.')
 ) as changes(n,decision_state,appeal_state,old_reason,decision_reason,appeal_reason)
 loop
  report_id:=('99340000-0000-4000-8000-'||lpad(item.n::text,12,'0'))::uuid;
  decision_id:=('99340000-0000-4000-8000-'||lpad((100+item.n)::text,12,'0'))::uuid;
  appeal_id:=('99340000-0000-4000-8000-'||lpad((200+item.n)::text,12,'0'))::uuid;
  select * into strict d from public.moderation_decisions where id=decision_id for update;
  select * into strict a from public.moderation_appeals where id=appeal_id for update;
  if d.report_id<>report_id or d.affected_user_id<>subject or a.user_id<>subject
   or a.decision_id<>d.id or d.state<>item.decision_state or a.status<>item.appeal_state
   or d.decided_by is distinct from reviewer or a.reviewed_by is distinct from reviewer
   or d.original_payload->>'fixture' is distinct from 'report-history-2026-12-03' then
   raise exception 'Exact historical fixture required';end if;
  expected_decision:=prefix||case when restore then item.decision_reason else item.old_reason end;
  expected_appeal:=prefix||case when restore then item.appeal_reason else item.old_reason end;
  next_decision:=prefix||case when restore then item.old_reason else item.decision_reason end;
  next_appeal:=prefix||case when restore then item.old_reason else item.appeal_reason end;
  if d.rationale=next_decision and a.review_reason=next_appeal then continue;end if;
  if d.rationale is distinct from expected_decision or a.review_reason is distinct from expected_appeal then
   raise exception 'Stored reasons changed; do not overwrite';end if;
  update public.moderation_decisions set rationale=next_decision where id=d.id;
  update public.moderation_appeals set review_reason=next_appeal where id=a.id;
  if (select to_jsonb(x)-'rationale' from public.moderation_decisions x where id=d.id)
    is distinct from to_jsonb(d)-'rationale' or
   (select to_jsonb(x)-'review_reason' from public.moderation_appeals x where id=a.id)
    is distinct from to_jsonb(a)-'review_reason' then
   raise exception 'Correction changed another historical field';end if;
  insert into public.admin_audit_log(actor_id,actor_role,action,entity_type,entity_id,reason,metadata)
  values(reviewer,'super_admin',case when restore then 'report.history_fixture_reasons_restored'
   else 'report.history_fixture_reasons_corrected' end,'report',report_id::text,
   '[STAGING HISTORY FIXTURE] Owner-authorized fixture text maintenance; no moderation decision or appeal was performed.',
   jsonb_build_object('fixture','report-history-2026-12-03','decision_id',d.id,'appeal_id',a.id,
    'previous_decision_reason',d.rationale,'previous_appeal_reason',a.review_reason,
    'decision_reason',next_decision,'appeal_reason',next_appeal));
 end loop;
 if preserved is distinct from jsonb_build_array(
  (select jsonb_agg(to_jsonb(p) order by p.id) from public.profiles p where id in(subject,reporter)),
  (select jsonb_agg(to_jsonb(r) order by r.id) from public.reports r),
  (select jsonb_agg(to_jsonb(t) order by t.report_id) from public.admin_report_triage t)) then
  raise exception 'Correction changed a profile, report or assignment';end if;
 if exists(select 1 from public.moderation_notices) or exists(select 1 from public.moderation_account_actions) then
  raise exception 'Unexpected notice or account consequence';end if;
end $fixture$;
select ref.reference,d.rationale,a.review_reason,d.state decision_state,a.status appeal_status,
 d.decided_by,d.decided_at,a.reviewed_by,a.reviewed_at
from public.moderation_decisions d join public.moderation_appeals a on a.decision_id=d.id
join portal_reference_private.records ref on ref.kind='report' and ref.record_id=d.report_id
where d.id in('99340000-0000-4000-8000-000000000102','99340000-0000-4000-8000-000000000103')
order by ref.reference;
rollback;
