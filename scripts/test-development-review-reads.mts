// Owned offline database only. No target, credentials or hosted writes accepted.
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { createCleanRoom } from './database/clean-room.mts';
import { source } from './database/integration.mts';
import {
  installDevelopmentBase,
  developmentDefinitions,
  developmentRealmSql,
  provisionDevelopmentFixture,
  developmentFixtureId as staff,
  developmentFixtureToken,
} from './database/admin-development-fixture.mts';
import { buildAdminDevelopmentSql } from './build-admin-development-sql.mts';

assert.equal(process.argv.length, 2);
const room = createCleanRoom();
const sql = (body: string) =>
  room.sql('set role postgres;set search_path=public,extensions;\n' + body);
const id = (n: number) => `99520000-0000-4000-8000-${String(n).padStart(12, '0')}`;
function call(name: string, args: Record<string, unknown>, actor = staff(1)) {
  return JSON.parse(
    sql(`set session authorization doji_staging_development_login;set role doji_staging_development;
    select admin_development_private.invoke_v1('${createHash('sha256').update(developmentFixtureToken).digest('hex')}',
    '${actor}','${name}',$args$${JSON.stringify(args)}$args$::jsonb,'${randomUUID()}');`),
  );
}
try {
  await room.start();
  await installDevelopmentBase(room);
  const candidate = buildAdminDevelopmentSql(developmentDefinitions(sql));
  sql(developmentRealmSql);
  sql(candidate);
  provisionDevelopmentFixture(sql);
  sql(`update admin_development_private.settings set enabled=true;
    update staff_workflow_private.settings set enabled=true,extended_enabled=true,safety_queue_enabled=true;`);
  sql(source('supabase/overlays/safety_removal_conversation_v1.sql'));
  sql(source('supabase/overlays/safety_removal_conversation_development_v1.sql'));
  sql(source('supabase/overlays/development_idea_review_v1.sql'));
  sql(`insert into auth.users(id,aud,role,email,raw_user_meta_data)
    values('${id(1)}','authenticated','authenticated','synthetic@test.invalid',
      jsonb_build_object('terms_version','2026-08-20','privacy_version','2026-08-20','terms_accepted_at',now(),'privacy_accepted_at',now()));
    insert into public.profiles(id,username,display_name) values('${id(1)}','review_fixture','Synthetic submitter');
    insert into public.challenge_suggestions(id,user_id,kind,body,body_hash,options,status)
    values('${id(2)}','${id(1)}','poll','Choose a synthetic activity','fixture-hash','["Read","Walk"]','pending');
    insert into staff_workflow_private.history(kind,case_id,revision,actor_id,prior_owner,next_owner,action,occurred_at)
    values('suggestion','${id(2)}',1,'${staff(1)}',null,'${staff(1)}','claim','2026-12-05T12:00:00Z'),
    ('suggestion','${id(2)}',2,'${staff(1)}','${staff(1)}','${staff(2)}','assign','2026-12-05T13:00:00Z');
    insert into public.admin_audit_log(actor_id,actor_role,action,entity_type,entity_id,reason)
    values('${staff(1)}','super_admin','editorial.pending','suggestion','${id(2)}','Actual recorded editorial reason');
    insert into public.safety_removal_cases(id,token_hash,request_hash,request,queue,priority,state,assigned_to)
    values('${id(3)}','${'a'.repeat(64)}','fixture','{"name":"Synthetic requester"}','restricted_safety','critical','needs_information','${staff(1)}');
    insert into public.safety_removal_history(id,case_id,actor_id,action,internal_note,public_message)
    values('${id(4)}','${id(3)}','${staff(1)}','needs_information','Private rationale','Which synthetic photo?');`);
  const ideaArgs = { p_kind: 'suggestions', p_id: id(2) };
  const idea = call('get_admin_idea_review_v1', ideaArgs);
  assert.equal(idea.ok, true, JSON.stringify(idea));
  assert.equal(idea.result.author, 'Synthetic submitter');
  assert.equal(idea.result.author_username, 'review_fixture');
  assert.equal(idea.result.body, 'Choose a synthetic activity');
  assert.deepEqual(idea.result.options, ['Read', 'Walk']);
  assert.equal(idea.result.review_activity.length, 3);
  assert.equal(
    idea.result.review_activity.find((e: { id: string }) => e.id === 'assignment:1').action,
    'assigned',
  );
  assert.equal(
    idea.result.review_activity.find((e: { id: string }) => e.id === 'assignment:2').action,
    'reassigned',
  );
  assert.ok(
    idea.result.review_activity.every(
      (e: { actor_name: string }) => e.actor_name === 'Test persona 1',
    ),
  );
  assert.equal(call('get_admin_idea_review_v1', ideaArgs, staff(2)).ok, false);
  sql(`insert into public.admin_audit_log(actor_id,actor_role,action,entity_type,entity_id,reason,occurred_at)
    select '${staff(1)}','super_admin','editorial.pending','suggestion','${id(2)}','Bounded history fixture',
      '2020-01-01'::timestamptz + n * interval '1 minute' from generate_series(1,35) n;
    insert into staff_workflow_private.history(kind,case_id,revision,actor_id,prior_owner,next_owner,action,occurred_at)
    select 'suggestion','${id(2)}',n,'${staff(1)}','${staff(1)}','${staff(2)}','assign',
      '2020-01-01'::timestamptz + n * interval '1 minute' from generate_series(3,37) n;`);
  const bounded = call('get_admin_idea_review_v1', ideaArgs).result.review_activity;
  assert.equal(bounded.length, 30);
  assert.equal(new Set(bounded.map((entry: { id: string }) => entry.id)).size, 30);
  assert.ok(bounded.every((entry: { occurred_at: string }, index: number) =>
    index === 0 || Date.parse(entry.occurred_at) <= Date.parse(bounded[index - 1].occurred_at)));
  assert.equal(
    call('get_admin_idea_review_v1', { ...ideaArgs, p_kind: 'announcements' }).ok,
    false,
  );
  assert.equal(
    call('get_admin_safety_conversation_v1', { p_id: id(3) }).ok,
    false,
    'Replies gate closed',
  );
  sql('update safety_conversation_private.settings set enabled=true;');
  sql(`set role service_role;set request.jwt.claims='{"role":"service_role"}';
    select public.reply_safety_removal_v1('${id(3)}','${'a'.repeat(64)}','${id(4)}','${id(5)}','The synthetic blue mug photo.');`);
  const removal = call('get_admin_safety_conversation_v1', { p_id: id(3) });
  assert.equal(removal.ok, true, JSON.stringify(removal));
  assert.equal(removal.result.state, 'reviewing');
  assert.equal(removal.result.replies[0].body, 'The synthetic blue mug photo.');
  assert.equal(removal.result.replies[0].requested_by, 'Test persona 1');
  assert.equal(removal.result.history[0].actor_name, 'Requester');
  sql(source('supabase/overlays/portal_record_references_v1.sql'));
  sql(`update portal_reference_private.settings set enabled=true;
    select portal_reference_private.backfill();`);
  const reference = sql(`select reference from portal_reference_private.records where kind='external_intake' and record_id='${id(3)}';`);
  assert.match(reference, /^SAFE-\d+$/);
  assert.equal(call('get_admin_safety_conversation_v1', { p_id: id(3) }).result.reference, reference);
  const ideaReference = sql(`select reference from portal_reference_private.records where kind='suggestion' and record_id='${id(2)}';`);
  assert.match(ideaReference, /^DJ-\d+$/);
  assert.equal(call('get_admin_idea_review_v1', ideaArgs).result.reference, ideaReference);
  assert.equal(
    call('get_admin_safety_conversation_v1', { p_id: id(3) }, staff(2)).ok,
    false,
    'Restricted read denied',
  );
  sql(`update public.admin_employees set status='disabled' where id='${staff(1)}';`);
  assert.equal(call('get_admin_idea_review_v1', ideaArgs).ok, false);
  assert.equal(call('get_admin_safety_conversation_v1', { p_id: id(3) }).ok, false);
  sql(source('supabase/overlays/development_idea_review_v1.rollback.sql'));
  assert.equal(sql("select count(*) from admin_development_private.routes where name='get_admin_idea_review_v1';"), '0');
  assert.equal(sql("select has_function_privilege('doji_employee','public.get_admin_idea_review_v1(text,uuid)','execute');"), 'f');
  assert.equal(sql('select count(*) from staff_workflow_private.history;'), '37');
  console.log(
    'PASS: authorized bounded Doji activity, real actor/owner attribution, restricted requester conversation, revocation and retaining rollback.',
  );
} finally {
  room.stop();
}
