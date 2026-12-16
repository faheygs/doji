// Synthetic, network-disabled disposable database. No hosted target accepted.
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
import { removalOverlap } from './database/safety-ownership-race.mts';
import { verifyEmployeeModerationBridge } from './database/employee-moderation-bridge.mts';
import { verifyEmployeeRecordReferences } from './database/employee-record-references.mts';
import { verifyEmployeeModerationRecovery } from './database/employee-moderation-recovery.mts';
import { verifyEmployeeIdeaQueueState } from './database/employee-idea-queue-state.mts';
assert.equal(process.argv.length, 2);
const room = createCleanRoom();
const sql = (body: string) =>
  room.sql('set role postgres;set search_path=public,extensions;\n' + body);
const id = (n: number) => `99740000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const hash = createHash('sha256').update(developmentFixtureToken).digest('hex');
const invocation = (
  name: string,
  args: unknown,
  actor = staff(1),
) => `set session authorization doji_staging_development_login;set role doji_staging_development;
 select admin_development_private.invoke_v1('${hash}','${actor}','${name}',$args$${JSON.stringify(args)}$args$,'${randomUUID()}');`;
const call = (name: string, args: unknown, actor = staff(1)) =>
  JSON.parse(sql(invocation(name, args, actor)));
const fingerprint = () =>
  sql(`select md5(string_agg(pg_get_functiondef(p.oid)||p.proowner::text||coalesce(p.proacl::text,''),'' order by p.oid))
 from pg_proc p where p.prokind='f' and p.pronamespace in ('public'::regnamespace,'auth'::regnamespace)
 and p.proname not in ('admin_case_ownership_command_v1','admin_moderation_assignment_v2','admin_assign_moderation_v2',
 'admin_moderation_assignment_history_v2','admin_moderation_queue_v2','admin_moderation_overview_v2')`);
try {
  await room.start();
  console.log('Owned offline database ready.');
  await installDevelopmentBase(room);
  sql(developmentRealmSql);
  sql(buildAdminDevelopmentSql(developmentDefinitions(sql)));
  provisionDevelopmentFixture(sql);
  // This network-disabled fixture contains synthetic values only. Surface SQL
  // assertion failures here; the deployed gateway still returns safe categories.
  sql(`do $$declare body text;begin
   body:=pg_get_functiondef('admin_development_private.invoke_v1(text,uuid,text,jsonb,uuid)'::regprocedure);
   execute replace(body,'code:=sqlstate; result:=null;','code:=sqlstate; result:=jsonb_build_object(''error'',sqlerrm);');
  end$$;`);
  sql(`update admin_development_private.settings set enabled=true;
 update staff_workflow_private.settings set enabled=true,extended_enabled=true,safety_queue_enabled=true,events_enabled=true;`);
  for (const name of [
    'report_conversation_v1',
    'portal_record_references_v1',
    'submitted_doji_terminal_v1',
  ])
    sql(source(`supabase/overlays/${name}.sql`));
  sql(
    `update portal_reference_private.settings set enabled=true;update report_conversation_private.settings set enabled=true;`,
  );
  const before = fingerprint();
  const original = sql(
    `select md5(pg_get_functiondef('public.admin_case_ownership_command_v1(text,uuid,bigint,text,text,uuid,uuid)'::regprocedure))`,
  );
  console.log('Ownership baseline:', original);
  for (const name of [
    'moderation_assignment_v2',
    'moderation_assignment_development_v2',
    'moderation_queue_v2',
    'moderation_queue_development_v2',
  ])
    sql(source(`supabase/overlays/${name}.sql`));
  assert.equal(fingerprint(), before, 'Existing member functions, owners and ACLs unchanged');
  sql(`insert into auth.users(id,aud,role,email,raw_user_meta_data) values('${id(1)}','authenticated','authenticated','closeout@test.invalid',
 jsonb_build_object('terms_version','2026-08-20','privacy_version','2026-08-20','terms_accepted_at',now(),'privacy_accepted_at',now()));
 insert into public.profiles(id,username,display_name) values('${id(1)}','closeout_fixture','Synthetic member');
 insert into public.reports(id,reporter_id,reported_user_id,target_kind,reason,reason_detail,notes,created_at)
 select ('99740000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'${id(1)}','${id(1)}','account','spam_scam','spam','Private synthetic complaint',now()-interval '2 days' from generate_series(10,45)n;
 insert into public.admin_report_triage(report_id,queue,priority) values('${id(45)}','restricted_safety','critical') on conflict(report_id) do update set queue=excluded.queue,priority=excluded.priority;
 insert into public.moderation_decisions(id,report_id,affected_user_id,content_kind,action,policy_code,severity,rationale,user_notice,decided_by)
 values('${id(50)}','${id(10)}','${id(1)}','account','no_violation','no_violation','none','Synthetic original decision rationale','Synthetic member notice','${staff(1)}');
 insert into public.moderation_appeals(id,decision_id,user_id,statement) values('${id(51)}','${id(50)}','${id(1)}','Synthetic appeal statement for tests');
 insert into public.challenge_suggestions(id,user_id,kind,body,body_hash,options,status) values('${id(60)}','${id(1)}','question','Synthetic submitted prompt','closeout-fixture','[]','pending');
 insert into public.safety_removal_cases(id,token_hash,request_hash,request,queue,priority,state,deadline_at)
 values('${id(70)}','${'a'.repeat(64)}','synthetic','{"reason":"privacy","detail":"privacy_personal_info","statement":"Private synthetic complaint"}','moderation','high','received',now()-interval '1 hour');
 insert into report_conversation_private.requests(id,report_id,requested_by,question) values('${id(80)}','${id(11)}','${staff(1)}','Synthetic information request');`);
  const query = {
    kind: 'report',
    queue: 'moderation',
    state: 'open',
    owner: 'all',
    size: 20,
    sort: 'at',
    direction: 'asc',
    filter: null,
    cursor: null,
  };
  const read = (overrides = {}, actor = staff(1)) =>
    call('admin_moderation_queue_v2', { p_query: { ...query, ...overrides } }, actor);
  assert.equal(read().ok, false, 'Queue gate disabled');
  assert.equal(call('admin_assign_moderation_v2', {}).ok, false);
  sql(
    `update moderation_assignment_private.settings set enabled=true;update moderation_queue_private.settings set enabled=true;`,
  );
  let first = read();
  assert.equal(first.ok, true, JSON.stringify(first));
  assert.equal(first.result.items.length, 20);
  const second = read({ cursor: first.result.next_cursor });
  assert.equal(second.ok, true, JSON.stringify(second));
  assert.equal(second.result.items.length, 15);
  assert.equal(
    new Set([...first.result.items, ...second.result.items].map((r) => r.id)).size,
    35,
    'No missing or duplicate timestamp ties',
  );
  assert.equal(read({ state: 'information_needed' }).result.items[0].id, id(11));
  assert.equal(read({ queue: 'restricted_safety' }, staff(2)).ok, false);
  assert.equal(read({ queue: 'restricted_safety' }).result.items.length, 1);
  assert.equal(read({}, staff(3)).ok, false);
  for (const invalid of [
    { size: 100 },
    { sort: 'notes' },
    { direction: 'desc;delete' },
    { cursor: { value: 'x' } },
    { filter: { field: 'statement', operator: 'contains', value: 'private' } },
  ])
    assert.equal(read(invalid).ok, false);
  for (const sort of ['subject', 'reference', 'status', 'owner_name', 'priority', 'at'])
    for (const direction of ['asc', 'desc']) {
      first = read({ sort, direction });
      assert.equal(first.ok, true, JSON.stringify(first));
      const next = read({ sort, direction, cursor: first.result.next_cursor });
      assert.equal(
        new Set([...first.result.items, ...next.result.items].map((r) => r.id)).size,
        35,
        sort + direction,
      );
    }
  const matched = read({
    filter: { field: 'reference', operator: 'equals', value: first.result.items[0].reference },
  });
  assert.equal(matched.result.items.length, 1);
  const overview = call('admin_moderation_overview_v2', { p_queue: 'moderation' });
  assert.equal(overview.ok, true, JSON.stringify(overview));
  assert.equal(overview.result.counts.report.total, 35);
  assert.equal(overview.result.counts.external_intake.total, 1);
  assert.equal(overview.result.urgent_count, 36);
  assert.equal(overview.result.urgent.length, 5);
  assert.equal(overview.result.ideas.total, 1);
  assert.equal(
    call('admin_moderation_overview_v2', { p_queue: 'moderation' }, staff(2)).result.ideas,
    null,
  );
  const assignment = (kind = 'appeal', record = id(51)) =>
    call('admin_moderation_assignment_v2', { p_kind: kind, p_id: record });
  const payload = (
    target: string,
    kind = 'appeal',
    record = id(51),
    reason = 'Synthetic reassignment reason.',
  ) => {
    const state = assignment(kind, record);
    assert.equal(state.ok, true, JSON.stringify(state));
    return {
      p_kind: kind,
      p_id: record,
      p_target: target,
      p_revision: state.result.revision,
      p_source_version: state.result.source_version,
      p_request_id: randomUUID(),
      p_reason: reason,
    };
  };
  const send = (input: unknown, actor = staff(1)) =>
    call('admin_assign_moderation_v2', input, actor);
  assert.equal(
    send(payload(staff(1)), staff(2)).ok,
    false,
    'Non-admin initial other assignment denied',
  );
  const firstAssign = payload(staff(2));
  assert.equal(send(firstAssign).ok, true);
  assert.deepEqual(send(firstAssign), send(firstAssign), 'Exact retry');
  assert.equal(send({ ...firstAssign, p_reason: 'Different reason on reused key' }).ok, false);
  assert.equal(send(payload(staff(1), 'appeal', id(51), '')).ok, false, 'Reason required');
  assert.equal(send({ ...payload(staff(1)), p_target: null }).ok, false, 'Unassignment denied');
  assert.equal(send(payload(staff(1)), staff(2)).ok, true, 'Owner may reassign');
  sql(
    `update portal_identity_private.identities set revoked=true where principal_id='${staff(2)}'`,
  );
  assert.equal(send(payload(staff(2))).ok, false, 'Revoked identity cannot receive ownership');
  sql(
    `update portal_identity_private.identities set revoked=false where principal_id='${staff(2)}'`,
  );
  const legacy = {
    p_kind: 'appeal',
    p_id: id(51),
    p_revision: assignment().result.revision,
    p_source_version: assignment().result.source_version,
    p_action: 'release',
    p_target: null,
    p_request_id: randomUUID(),
  };
  assert.equal(call('admin_case_ownership_command_v1', legacy).ok, false, 'Legacy release blocked');
  assert.equal(
    call('admin_case_ownership_command_v1', { ...legacy, p_action: 'assign', p_target: staff(2) })
      .ok,
    false,
    'Legacy reassignment blocked',
  );
  const race = payload(staff(2));
  assert.equal(
    (
      await removalOverlap(
        room,
        invocation('admin_assign_moderation_v2', race),
        invocation('admin_assign_moderation_v2', race),
      )
    ).ok,
    true,
  );
  const competing = payload(staff(1));
  assert.equal(
    (
      await removalOverlap(
        room,
        invocation('admin_assign_moderation_v2', competing),
        invocation('admin_assign_moderation_v2', { ...competing, p_request_id: randomUUID() }),
      )
    ).ok,
    false,
  );
  const history = call('admin_moderation_assignment_history_v2', {
    p_kind: 'appeal',
    p_id: id(51),
  });
  assert.equal(history.ok, true);
  assert.equal(history.result.items[0].action, 'reassigned');
  assert.equal(history.result.items[0].reason, 'Synthetic reassignment reason.');
  assert.ok(history.result.items[0].actor_name);
  assert.equal(
    send(payload(staff(2), 'suggestion', id(60))).ok,
    false,
    'Ineligible suggestion reviewer denied',
  );
  assert.equal(send(payload(staff(1), 'suggestion', id(60), '')).ok, true);
  sql(`update public.challenge_suggestions set status='rejected' where id='${id(60)}'`);
  assert.equal(
    send(payload(staff(1), 'suggestion', id(60))).ok,
    false,
    'Terminal submission immutable',
  );
  sql(`update public.admin_employees set status='disabled' where id='${staff(2)}'`);
  assert.equal(send(payload(staff(2))).ok, false, 'Disabled target denied');
  assert.equal(read({}, staff(2)).ok, false, 'Revoked reader denied');
  assert.equal(fingerprint(), before);
  // Representative open-queue load, with no network or scheduled jobs. Measure
  // server execution, not Node/container startup, against the gateway's 3s budget.
  sql(`update staff_workflow_private.settings set events_enabled=false;
   insert into public.reports(id,reporter_id,reported_user_id,target_kind,reason,reason_detail,notes,created_at)
   select ('99740001-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'${id(1)}','${id(1)}','account','spam_scam','spam','Synthetic load fixture',now()-interval '1 day' from generate_series(1,10000)n;
   analyze public.reports;analyze public.admin_report_triage;analyze portal_reference_private.records;`);
  for (const statement of [
    `public.admin_moderation_overview_v2('moderation')`,
    `public.admin_moderation_queue_v2('${JSON.stringify({ ...query, sort: 'subject', direction: 'desc', filter: { field: 'subject', operator: 'contains', value: 'spam' } })}'::jsonb)`,
  ]) {
    const plan = JSON.parse(
      sql(`set role doji_employee;set request.jwt.claims='{"sub":"${staff(1)}","role":"doji_employee","aal":"aal2"}';
      explain(analyze,format json) select ${statement};`),
    );
    const elapsed = plan[0]['Execution Time'];
    assert.ok(elapsed < 1500, `10k synthetic rows must fit half the gateway budget: ${elapsed}ms`);
    console.log('10k-row server read:', Math.round(elapsed), 'ms');
  }
  for (const role of ['anon', 'authenticated', 'service_role', 'doji_business'])
    for (const sig of [
      'public.admin_moderation_queue_v2(jsonb)',
      'public.admin_moderation_overview_v2(text)',
      'public.admin_assign_moderation_v2(text,uuid,bigint,text,uuid,uuid,text)',
    ])
      assert.equal(sql(`select has_function_privilege('${role}','${sig}','execute')`), 'f');
  const retained = sql(
    'select jsonb_agg(to_jsonb(h) order by kind,case_id,revision) from staff_workflow_private.history h',
  );
  verifyEmployeeModerationBridge(sql, id(1));
  verifyEmployeeRecordReferences(sql);
  verifyEmployeeIdeaQueueState(sql, id(1));
  await verifyEmployeeModerationRecovery(room, sql, id(1));
  sql(source('supabase/overlays/moderation_assignment_v2.rollback.sql'));
  sql(source('supabase/overlays/moderation_queue_v2.rollback.sql'));
  assert.equal(read().ok, false);
  assert.equal(send(payload(staff(1))).ok, false);
  assert.equal(
    sql(
      'select jsonb_agg(to_jsonb(h) order by kind,case_id,revision) from staff_workflow_private.history h',
    ),
    retained,
  );
  assert.equal(
    sql(
      `select md5(pg_get_functiondef('public.admin_case_ownership_command_v1(text,uuid,bigint,text,text,uuid,uuid)'::regprocedure))`,
    ),
    original,
  );
  assert.equal(sql('select count(*) from public.safety_removal_alerts'), '0');
  console.log(
    'PASS: authorized queues/summary, keyset sorts/filters, reason-required ownership, concurrent retries, history, terminal state, member isolation and retaining rollback.',
  );
} finally {
  room.stop();
}
