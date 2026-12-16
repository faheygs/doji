// Owned, network-disabled database only. No remote target or credentials accepted.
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
const id = (n: number) => `99530000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const hash = createHash('sha256').update(developmentFixtureToken).digest('hex');
function call(name: string, args: Record<string, unknown>, actor = staff(1)) {
  return JSON.parse(
    sql(`set session authorization doji_staging_development_login;set role doji_staging_development;
    select admin_development_private.invoke_v1('${hash}','${actor}','${name}',
    $args$${JSON.stringify(args)}$args$::jsonb,'${randomUUID()}');`),
  );
}
const fingerprint = () =>
  sql(`select jsonb_agg(jsonb_build_array(p.oid::regprocedure::text,md5(pg_get_functiondef(p.oid)),p.proacl::text)
 order by p.oid) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public'
 and p.proname in ('admin_editorial_command_v1','admin_idea_review_state_v1','get_admin_editorial_page_v1',
 'submit_challenge_suggestion','get_challenge_suggestions');`);
try {
  await room.start();
  await installDevelopmentBase(room);
  sql(developmentRealmSql);
  sql(buildAdminDevelopmentSql(developmentDefinitions(sql)));
  provisionDevelopmentFixture(sql);
  sql(`update admin_development_private.settings set enabled=true;
    update staff_workflow_private.settings set enabled=true,extended_enabled=true,safety_queue_enabled=true;`);
  const before = fingerprint();
  sql(source('supabase/overlays/submitted_doji_terminal_v1.sql'));
  sql(source('supabase/overlays/portal_record_references_v1.sql'));
  sql('update portal_reference_private.settings set enabled=true;');
  sql(source('supabase/overlays/development_idea_queue_v1.sql'));
  sql(`insert into auth.users(id,aud,role,email,raw_user_meta_data) values('${id(1)}','authenticated','authenticated','terminal@test.invalid',
    jsonb_build_object('terms_version','2026-08-20','privacy_version','2026-08-20','terms_accepted_at',now(),'privacy_accepted_at',now()));
    insert into public.profiles(id,username,display_name) values('${id(1)}','terminal_fixture','Synthetic submitter');
    insert into public.challenge_suggestions(id,user_id,kind,body,body_hash,options,status)
    select ('99530000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'${id(1)}','question',
    'A synthetic submitted prompt '||n,'terminal-fixture-'||n,'[]','pending' from generate_series(2,8) n;
    select portal_reference_private.backfill();`);
  const version = (n: number) =>
    sql(`select md5(to_jsonb(s)::text) from public.challenge_suggestions s where id='${id(n)}';`);
  const command = (n: number, action: string) => ({
    p_kind: 'suggestions',
    p_action: action,
    p_id: id(n),
    p_version: version(n),
    p_input: {},
    p_reason: 'Synthetic terminal qualification reason.',
    p_idempotency_key: randomUUID(),
  });
  const decide = (args: Record<string, unknown>, actor = staff(1)) =>
    call('admin_editorial_command_v1', args, actor);
  const claim = (n: number) =>
    call('admin_case_ownership_command_v1', {
      p_kind: 'suggestion',
      p_id: id(n),
      p_revision: 0,
      p_source_version: version(n),
      p_action: 'claim',
      p_target: null,
      p_request_id: randomUUID(),
    });
  assert.equal(decide(command(2, 'approved')).ok, false, 'Unassigned decisions denied');
  for (const n of [2, 3]) {
    assert.equal(claim(n).ok, true);
    const args = command(n, n === 2 ? 'approved' : 'rejected');
    assert.equal(decide(args, staff(2)).ok, false, 'Unauthorized actor denied');
    const result = decide(args);
    assert.equal(result.ok, true, JSON.stringify(result));
    assert.deepEqual(result.result.allowed_actions, []);
    const counts = () =>
      sql(`select jsonb_build_array((select count(*) from public.admin_audit_log),
      (select count(*) from public.admin_employee_command_receipts),(select count(*) from public.challenges),
      (select count(*) from public.domain_event_outbox),(select count(*) from public.spark_ledger));`);
    const committed = counts();
    assert.equal(decide(args).ok, true, 'Identical retry remains authorized');
    for (const action of ['approved', 'rejected', 'pending'])
      assert.equal(decide(command(n, action)).ok, false, 'No new terminal decision');
    assert.equal(decide({ ...args, p_reason: 'Different reason on the same key.' }).ok, false);
    assert.equal(counts(), committed, 'Retries and denied transitions leave no effects');
  }
  assert.equal(claim(4).ok, true);
  assert.equal(decide(command(4, 'pending')).ok, false, 'No reopening even on pending');
  const queue = {
    p_kind: 'suggestions',
    p_limit: 5,
    p_filter: 'all',
    p_before_at: null,
    p_before_id: null,
  };
  const first = call('get_admin_idea_queue_v1', queue);
  assert.equal(first.ok, true, JSON.stringify(first));
  assert.equal(first.result.items.length, 5);
  assert.ok(
    first.result.items.every((row: { reference: string }) => /^DJ-\d+$/.test(row.reference)),
  );
  const second = call('get_admin_idea_queue_v1', {
    ...queue,
    p_before_at: first.result.next_cursor.at,
    p_before_id: first.result.next_cursor.id,
  });
  assert.equal(second.result.items.length, 2);
  assert.equal(
    new Set([...first.result.items, ...second.result.items].map((row: { id: string }) => row.id))
      .size,
    7,
  );
  for (const filter of ['approved', 'rejected']) {
    const page = call('get_admin_idea_queue_v1', { ...queue, p_filter: filter });
    assert.equal(page.result.items.length, 1);
    assert.equal(page.result.items[0].status, filter);
  }
  assert.equal(call('get_admin_idea_queue_v1', queue, staff(2)).ok, false);
  assert.equal(call('get_admin_idea_queue_v1', { ...queue, p_kind: 'announcements' }).ok, false);
  assert.equal(call('get_admin_idea_queue_v1', { ...queue, p_limit: 500 }).ok, false);
  assert.equal(
    sql(
      "select has_function_privilege('authenticated','public.get_admin_idea_queue_v1(text,integer,timestamptz,uuid,text)','execute');",
    ),
    'f',
  );
  const history = sql('select count(*) from public.admin_audit_log;');
  sql(source('supabase/overlays/development_idea_queue_v1.rollback.sql'));
  assert.equal(call('get_admin_idea_queue_v1', queue).ok, false);
  sql(source('supabase/overlays/submitted_doji_terminal_v1.rollback.sql'));
  assert.equal(fingerprint(), before, 'Exact functions, ACLs and member contracts restored');
  assert.equal(sql('select count(*) from public.admin_audit_log;'), history);
  console.log(
    'PASS: final acceptance/rejection, assignment/permission denial, identical retry, no side effects, bounded status queue, references and retaining rollback.',
  );
} finally {
  room.stop();
}
