-- Synthetic review fixtures, authorized for ohrcupagdoilkwhecict only.
-- Rehearse with rollback; commit only after checking the explicit linked project.
begin;
set local lock_timeout='2s';
set local statement_timeout='20s';
do $fixture$
declare
  member_id constant uuid := '70199115-5f6d-48a1-9dc9-fc7ca584582b';
  row_data record;
  request_data jsonb;
  alerts_before bigint;
begin
  if not exists(select 1 from public.profiles where id=member_id and username='qa_atlas_001') then
    raise exception 'Exact Staging synthetic identity required';
  end if;
  if exists(select 1 from public.device_push_endpoints where user_id=member_id and active) then
    raise exception 'Synthetic recipient must have no active push endpoints';
  end if;
  if exists(select 1 from vault.decrypted_secrets where name in ('doji_project_url','doji_cron_secret')
    and nullif(btrim(decrypted_secret),'') is not null) then
    raise exception 'Admin-email configuration must be absent';
  end if;
  if exists(select 1 from public.challenge_suggestions where id::text like '99450000-%')
    or exists(select 1 from public.safety_removal_cases where id::text like '99450000-%') then
    raise exception 'Walkthrough fixture already exists; do not replay';
  end if;
  select count(*) into alerts_before from public.safety_removal_alerts;
  for row_data in select * from (values
    ('99450000-0000-4000-8000-000000000001'::uuid,'question','What small thing made you smile today?','[]'::jsonb),
    ('99450000-0000-4000-8000-000000000002'::uuid,'photo_idea','Photograph a pattern on an everyday object. Avoid faces and personal information.','[]'::jsonb),
    ('99450000-0000-4000-8000-000000000003'::uuid,'poll','Which relaxing activity would you choose?','["Reading","Walking","Drawing","Listening to music"]'::jsonb),
    ('99450000-0000-4000-8000-000000000004'::uuid,'wyr','Would you rather explore somewhere new or revisit a favorite place?','["Explore somewhere new","Revisit a favorite place"]'::jsonb),
    ('99450000-0000-4000-8000-000000000005'::uuid,'format_question','Describe your ideal weekend in exactly three words.','{"answer_rule":{"type":"exact_word_count","count":3}}'::jsonb)
  ) as v(id,kind,body,options) loop
    insert into public.challenge_suggestions(id,user_id,kind,body,body_hash,options,status)
    values(row_data.id,member_id,row_data.kind,'[STAGING WALKTHROUGH 2026-12-05] '||row_data.body,
      md5('staging-walkthrough:'||row_data.id::text),row_data.options,'pending');
  end loop;
  for row_data in select * from (values
    ('99450000-0000-4000-8000-000000000101'::uuid,'sexual_content','nonconsensual_intimate_images','depicted','Unassigned intake: verify assignment and required fields.'),
    ('99450000-0000-4000-8000-000000000102'::uuid,'sexual_content','nonconsensual_intimate_images','representative','Information-request scenario: the supplied location needs clarification.'),
    ('99450000-0000-4000-8000-000000000103'::uuid,'violence_hate_exploitation','credible_threat','witness','Review scenario: inspect the complaint and document the assessment.'),
    ('99450000-0000-4000-8000-000000000104'::uuid,'violence_hate_exploitation','credible_threat','witness','Closure scenario: this is an explicitly synthetic exercise with no harmful content.')
  ) as v(id,reason,detail,relationship,scenario) loop
    request_data := jsonb_build_object('name','Synthetic requester '||right(row_data.id::text,3),
      'contact','walkthrough-'||right(row_data.id::text,3)||'@example.invalid',
      'relationship',row_data.relationship,'location','Synthetic exercise: no live harmful content URL supplied.',
      'statement','[STAGING WALKTHROUGH 2026-12-05] '||row_data.scenario||' No real person is accused; no intimate or harmful material is included.',
      'signature','Synthetic test requester','consent',true,'reason',row_data.reason,'detail',row_data.detail);
    insert into public.safety_removal_cases(id,token_hash,request_hash,request,queue,priority,deadline_at)
    select row_data.id,encode(extensions.digest(gen_random_uuid()::text,'sha256'),'hex'),
      encode(extensions.digest(request_data::text,'sha256'),'hex'),request_data,
      case when tax.restricted then 'restricted_safety' else 'moderation' end,
      case when tax.restricted then 'critical' else 'normal' end,
      clock_timestamp()+case when tax.detail='nonconsensual_intimate_images' then interval '48 hours' else interval '24 hours' end
    from public.safety_removal_taxonomy_v1() tax where tax.reason=row_data.reason and tax.detail=row_data.detail;
    if not found then raise exception 'Synthetic taxonomy mismatch'; end if;
    insert into public.safety_removal_history(case_id,action,internal_note)
      values(row_data.id,'received','Owner-authorized synthetic Staging walkthrough. No email alert was queued.');
  end loop;
  if (select count(*) from public.safety_removal_alerts) <> alerts_before
    or exists(select 1 from net.http_request_queue where url like '%/functions/v1/send-admin-email') then
    raise exception 'Walkthrough must not enqueue external notifications';
  end if;
end
$fixture$;
select kind,record_id,reference from portal_reference_private.records where record_id::text like '99450000-%' order by kind,reference;
rollback;
