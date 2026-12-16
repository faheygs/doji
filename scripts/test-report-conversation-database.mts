// Owned local database only. No hosted credentials, emails, push or fixture output.
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { createCleanRoom } from './database/clean-room.mts';
import {
  installDevelopmentBase,
  developmentDefinitions,
  developmentRealmSql,
  provisionDevelopmentFixture,
  developmentFixtureId as staff,
} from './database/admin-development-fixture.mts';
import { buildAdminDevelopmentSql } from './build-admin-development-sql.mts';
import { source } from './database/integration.mts';
import { buildReportConversationReads } from './build-report-conversation-reads.mts';
import { verifyReportOwnership } from './database/report-ownership-fixture.mts';
import { verifyRecordReferences } from './database/record-references.mts';
import { verifyWorkspaceScope } from './database/workspace-scope.mts';
import { verifyReportUserHistory } from './database/report-user-history.mts';
import { verifyReportIntake } from './database/report-intake.mts';
import { verifyReportEvidence } from './database/report-evidence.mts';

assert.equal(process.argv.length, 2, 'No remote targets accepted');
const room = createCleanRoom();
const sql = (s: string) => room.sql('set role postgres;set search_path=public,extensions;\n' + s);
const id = (n: number) => `99010000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const hash = createHash('sha256').update('a'.repeat(43)).digest('hex');
const personalArgs = {
  p_kind: 'all',
  p_state: 'open',
  p_limit: 20,
  p_after_at: null,
  p_after_key: null,
};
const call = (actor: string, name: string, args: Record<string, unknown>) =>
  JSON.parse(
    sql(
      `set session authorization doji_staging_development_login;set role doji_staging_development;
   select admin_development_private.invoke_v1('${hash}','${actor}','${name}',
   $args$${JSON.stringify(args)}$args$::jsonb,'${randomUUID()}');`,
    ),
  );
const member = (actor: string, query: string) =>
  JSON.parse(
    sql(`begin;set local role authenticated;
 set local request.jwt.claims='{"sub":"${actor}","role":"authenticated"}';${query};rollback;`),
  );
const reply = (
  actor: string,
  request: string,
  response = 'Synthetic response',
  key = id(90),
  commit = false,
) =>
  JSON.parse(
    sql(`begin;set local role authenticated;
 set local request.jwt.claims='{"sub":"${actor}","role":"authenticated"}';
 select public.member_reply_report_information_v1('${request}','${response}','${key}');${commit ? 'commit' : 'rollback'};`),
  );
try {
  await room.start();
  await installDevelopmentBase(room);
  const base = developmentDefinitions(sql);
  sql(developmentRealmSql);
  sql(buildAdminDevelopmentSql(base));
  provisionDevelopmentFixture(sql);
  sql('update admin_development_private.settings set enabled=true');
  for (const name of [
    'report_conversation_v1',
    'report_conversation_commands_v1',
    'report_workflow_escalation_v1',
    'report_conversation_development_v1',
  ])
    sql(source(`supabase/overlays/${name}.sql`));
  sql(buildReportConversationReads(developmentDefinitions(sql)));
  sql(
    'update staff_workflow_private.settings set enabled=true,extended_enabled=true,history_reads_enabled=true',
  );
  sql(`insert into auth.users(id,aud,role,email,email_confirmed_at,raw_user_meta_data)
  select ('99010000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'authenticated','authenticated',
  'conversation-'||n||'@test.invalid',now(),jsonb_build_object('terms_version','2026-08-20',
  'privacy_version','2026-08-20','terms_accepted_at',now(),'privacy_accepted_at',now()) from generate_series(1,3)n;
  insert into public.profiles(id,username,display_name,timezone) select id,'conversation_'||right(id::text,1),'Synthetic reporter','America/Denver'
  from auth.users where email like 'conversation-%@test.invalid';
  insert into public.reports(id,reporter_id,reported_user_id,target_kind,reason,reason_detail,notes)
  values('${id(10)}','${id(1)}','${id(2)}','account','other','other','Synthetic report only');
  insert into public.admin_report_triage(report_id,assigned_to,assigned_at) values('${id(10)}','${staff(1)}',now())
  on conflict(report_id) do update set assigned_to=excluded.assigned_to,assigned_at=excluded.assigned_at;`);
  const question = {
    p_report_id: id(10),
    p_request_id: id(20),
    p_question: 'Please describe the synthetic test context.',
    p_follow_up: null,
  };
  assert.equal(
    call(staff(1), 'admin_request_report_information_v1', question).ok,
    false,
    'Disabled gate denies',
  );
  sql('update report_conversation_private.settings set enabled=true');
  assert.equal(
    call(staff(2), 'admin_request_report_information_v1', question).ok,
    false,
    'Other owner denied',
  );
  assert.equal(
    call(staff(1), 'admin_request_report_information_v1', { ...question, p_question: 'short' }).ok,
    false,
  );
  const first = call(staff(1), 'admin_request_report_information_v1', question);
  assert.equal(first.ok, true, JSON.stringify(first));
  assert.equal(first.result.replayed, false);
  const waitingPage = call(staff(1), 'get_admin_staff_work_page_conversation_v1', {
    p_kind: 'report',
    p_state: 'waiting',
  });
  assert.equal(waitingPage.ok, true, JSON.stringify(waitingPage));
  assert.equal(waitingPage.result.items[0].work_state, 'waiting');
  assert.equal(
    call(staff(1), 'get_admin_staff_work_page_conversation_v1', {
      p_kind: 'report',
      p_state: 'ready',
    }).result.items.length,
    0,
  );
  assert.equal(
    call(staff(1), 'get_admin_personal_work_page_conversation_v1', personalArgs).result.items[0]
      .work_state,
    'waiting',
  );
  assert.equal(
    call(staff(1), 'admin_request_report_information_v1', question).result.replayed,
    true,
  );
  assert.equal(
    call(staff(1), 'admin_request_report_information_v1', {
      ...question,
      p_question: 'Different question same key',
    }).ok,
    false,
  );
  assert.equal(
    call(staff(1), 'admin_request_report_information_v1', { ...question, p_request_id: id(21) }).ok,
    false,
    'Only one pending request',
  );
  const own = member(id(1), 'select public.member_report_conversations_v1()');
  assert.equal(own.items.length, 1);
  assert.deepEqual(
    Object.keys(own.items[0]).sort(),
    ['id', 'report_id', 'question', 'created_at', 'response', 'responded_at'].sort(),
  );
  assert.equal(
    member(id(2), 'select public.member_report_conversations_v1()').items.length,
    0,
    'Subject cannot read reporter thread',
  );
  assert.throws(() => reply(id(2), id(20)), 'Subject cannot reply');
  assert.throws(() => reply(id(3), id(20)), 'Unrelated member cannot reply');
  assert.throws(() => member(id(1), 'select public.member_report_conversations_v1(null,null,999)'));
  assert.equal(
    call(staff(1), 'admin_report_conversation_v1', { p_report_id: id(10) }).result
      .waiting_request_id,
    id(20),
  );
  assert.throws(
    () => sql(`update public.reports set status='dismissed' where id='${id(10)}'`),
    'Closing is guarded',
  );
  assert.throws(
    () => sql(`update public.admin_report_triage set assigned_to=null where report_id='${id(10)}'`),
    'Owner cannot be dropped',
  );
  const beforeOwner = sql(
    `select assigned_to||':'||assigned_at::text from public.admin_report_triage where report_id='${id(10)}'`,
  );
  assert.equal(reply(id(1), id(20), 'Synthetic response', id(90), true).replayed, false);
  assert.equal(
    call(staff(1), 'get_admin_staff_work_page_conversation_v1', {
      p_kind: 'report',
      p_state: 'waiting',
    }).result.items.length,
    0,
  );
  assert.equal(
    call(staff(1), 'get_admin_personal_work_page_conversation_v1', personalArgs).result.items[0]
      .work_state,
    'ready',
  );
  assert.equal(reply(id(1), id(20)).replayed, true);
  assert.throws(() => reply(id(1), id(20), 'Changed response'));
  assert.throws(() => reply(id(1), id(20), 'Synthetic response', id(91)));
  assert.equal(
    sql(
      `select assigned_to||':'||assigned_at::text from public.admin_report_triage where report_id='${id(10)}'`,
    ),
    beforeOwner,
  );
  assert.equal(
    call(staff(1), 'admin_report_conversation_v1', { p_report_id: id(10) }).result
      .waiting_request_id,
    null,
  );
  assert.equal(
    sql(`select status from public.reports where id='${id(10)}'`),
    'pending',
    'Reply leaves enforcement workflow untouched',
  );
  assert.equal(
    member(id(1), 'select public.member_report_conversations_v1()').items[0].response,
    'Synthetic response',
  );
  assert.equal(
    call(staff(1), 'admin_request_report_information_v1', { ...question, p_request_id: id(21) }).ok,
    true,
    'Next request after response',
  );
  assert.equal(reply(id(1), id(20)).replayed, true, 'Old reply cannot answer new request');
  assert.equal(
    call(staff(1), 'admin_report_conversation_v1', { p_report_id: id(10) }).result
      .waiting_request_id,
    id(21),
  );
  assert.equal(
    sql(
      `select count(*) from public.domain_event_outbox where event_type='report.conversation.changed'`,
    ),
    '3',
    'Replays emit no hints',
  );
  for (const role of ['anon', 'authenticated', 'service_role', 'doji_employee'])
    assert.equal(
      sql(`select has_table_privilege('${role}','report_conversation_private.requests','SELECT')`),
      'f',
    );
  const beforeEscalation = sql(
    `select to_jsonb(t)-'updated_at' from public.admin_report_triage t where report_id='${id(10)}'`,
  );
  const escalation = {
    p_report_id: id(10),
    p_command_id: id(60),
    p_reason: 'Synthetic urgent attention while awaiting information.',
  };
  assert.equal(
    call(staff(2), 'admin_escalate_report_workflow_v1', escalation).ok,
    false,
    'Only assigned owner can escalate',
  );
  const urgent = call(staff(1), 'admin_escalate_report_workflow_v1', escalation);
  assert.equal(urgent.ok, true, JSON.stringify(urgent));
  assert.equal(
    call(staff(1), 'admin_escalate_report_workflow_v1', escalation).result.replayed,
    true,
  );
  assert.equal(
    call(staff(1), 'admin_escalate_report_workflow_v1', {
      ...escalation,
      p_reason: 'A different escalation reason.',
    }).ok,
    false,
  );
  assert.equal(
    sql(
      `select to_jsonb(t)-'updated_at' from public.admin_report_triage t where report_id='${id(10)}'`,
    ),
    beforeEscalation,
    'Escalation preserves assignment, queue, priority and all existing deadlines',
  );
  assert.equal(
    sql(`select count(*) from public.moderation_decisions where report_id='${id(10)}'`),
    '0',
    'Workflow escalation does not quarantine',
  );
  const escalated = call(staff(1), 'admin_report_conversation_v1', { p_report_id: id(10) }).result;
  assert.equal(
    escalated.waiting_request_id,
    id(21),
    'Escalation does not answer the pending question',
  );
  assert.equal(escalated.escalation.reason, escalation.p_reason);
  assert.equal(
    member(id(1), 'select public.member_report_conversations_v1()').escalation,
    undefined,
    'Internal escalation stays private',
  );
  const quarantine = call(staff(1), 'admin_decide_report_v3', {
    p_report_id: id(10),
    p_action: 'escalate_restricted',
    p_policy_code: 'violence_threats',
    p_severity: 'level_3',
    p_reason: 'Synthetic explicit urgent quarantine, separate from workflow escalation.',
    p_user_notice: 'Synthetic content under restricted review.',
    p_account_action: null,
    p_restriction_days: null,
    p_idempotency_key: 'synthetic-explicit-quarantine-001',
  });
  assert.equal(quarantine.ok, true, JSON.stringify(quarantine));
  assert.equal(
    sql(
      `select assigned_to||':'||assigned_at::text from public.admin_report_triage where report_id='${id(10)}'`,
    ),
    beforeOwner,
  );
  assert.equal(
    call(staff(1), 'admin_report_conversation_v1', { p_report_id: id(10) }).result
      .waiting_request_id,
    id(21),
  );
  assert.equal(
    call(staff(2), 'admin_report_conversation_v1', { p_report_id: id(10) }).ok,
    false,
    'Explicit restricted quarantine preserves its existing access boundary',
  );
  verifyReportOwnership(sql, call);
  verifyWorkspaceScope(sql, call);
  await verifyRecordReferences(room, call);
  verifyReportUserHistory(sql, call);
  verifyReportIntake(sql, call);
  verifyReportEvidence(sql, call);
  const history = sql('select count(*) from report_conversation_private.requests');
  sql(source('supabase/overlays/report_conversation_v1.rollback.sql'));
  assert.throws(() => member(id(1), 'select public.member_report_conversations_v1()'));
  assert.equal(
    sql('select count(*) from report_conversation_private.requests'),
    history,
    'Rollback retains history',
  );
  console.log(
    'PASS: disabled admission, employee ownership, member privacy, bounded reads, exact retry, waiting guards, reply history, retained assignment, ID-only hints, retaining rollback',
  );
} finally {
  room.stop();
}
