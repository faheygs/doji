// Network-disabled owned database only; never accepts hosted credentials or targets.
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
} from './database/admin-development-fixture.mts';
import { buildAdminDevelopmentSql } from './build-admin-development-sql.mts';
import { removalOverlap } from './database/safety-ownership-race.mts';

assert.equal(process.argv.length, 2);
const room = createCleanRoom();
const sql = (body: string) =>
  room.sql('set role postgres;set search_path=public,extensions;\n' + body);
const id = '99530000-0000-4000-8000-000000000001';
const hash = createHash('sha256').update('a'.repeat(43)).digest('hex');
const call = (actor: string, name: string, args: unknown) =>
  JSON.parse(
    sql(
      `set session authorization doji_staging_development_login;set role doji_staging_development;
   select admin_development_private.invoke_v1('${hash}','${actor}','${name}',$args$${JSON.stringify(args)}$args$,'${randomUUID()}');`,
    ),
  );
const state = () =>
  JSON.parse(sql(`select to_jsonb(c) from public.safety_removal_cases c where id='${id}'`));
const command = (action: string, target?: string) => ({
  p_id: id,
  p_revision: state().revision,
  p_command_id: randomUUID(),
  p_input: {
    action,
    note: 'Synthetic workflow qualification reason.',
    ...(target ? { target } : {}),
  },
});
const send = (input: unknown, actor = staff(1)) =>
  call(actor, 'admin_safety_removal_command_v1', input);
const fingerprint = () =>
  sql(`select md5(string_agg(pg_get_functiondef(p.oid)||p.proowner::text||coalesce(p.proacl::text,''),'' order by p.oid))
 from pg_proc p where p.prokind='f' and p.pronamespace in ('public'::regnamespace,'auth'::regnamespace)
 and p.proname not in ('admin_safety_removal_command_v1','get_admin_safety_conversation_v1','admin_safety_assignment_v1')`);
try {
  await room.start();
  await installDevelopmentBase(room);
  sql(developmentRealmSql);
  sql(buildAdminDevelopmentSql(developmentDefinitions(sql)));
  provisionDevelopmentFixture(sql);
  sql('update admin_development_private.settings set enabled=true');
  for (const name of [
    'safety_removal_conversation_v1',
    'safety_removal_reply_workflow_v1',
    'safety_removal_conversation_development_v1',
  ])
    sql(source(`supabase/overlays/${name}.sql`));
  const before = fingerprint();
  sql(source('supabase/overlays/safety_removal_ownership_v1.sql'));
  sql(source('supabase/overlays/safety_removal_ownership_development_v1.sql'));
  assert.equal(fingerprint(), before, 'Member functions, auth and grants unchanged');
  sql(`update safety_conversation_private.settings set enabled=true;
    insert into public.safety_removal_cases(id,token_hash,request_hash,request,queue,priority,state,deadline_at)
    values('${id}','${'a'.repeat(64)}','synthetic','{"statement":"Original synthetic complaint"}','moderation','normal','received','2030-01-01');`);
  assert.equal(send(command('assign', staff(1))).ok, false, 'Disabled writes');
  sql('update safety_ownership_private.settings set enabled=true');
  assert.equal(
    send(command('assign', staff(1)), staff(2)).ok,
    false,
    'Non-admin cannot initially assign another',
  );
  const first = command('assign', staff(2));
  assert.equal(send(first).ok, true);
  assert.deepEqual(send(first), send(first), 'Identical retry returns same receipt');
  assert.equal(
    send({ ...first, p_input: { ...first.p_input, note: 'Changed request reason.' } }).ok,
    false,
  );
  assert.equal(send({ ...first, p_command_id: randomUUID() }).ok, false, 'Stale revision');
  assert.equal(state().assigned_to, staff(2));
  const raceSql = (
    payload: unknown,
  ) => `set session authorization doji_staging_development_login;set role doji_staging_development;
    select admin_development_private.invoke_v1('${hash}','${staff(1)}','admin_safety_removal_command_v1',$args$${JSON.stringify(payload)}$args$,'${randomUUID()}');`;
  const concurrent = command('assign', staff(1));
  assert.equal(
    (await removalOverlap(room, raceSql(concurrent), raceSql(concurrent))).ok,
    true,
    'Concurrent identical receipt replay',
  );
  const count = sql(`select count(*) from public.safety_removal_history where case_id='${id}'`);
  const competing = command('assign', staff(2));
  assert.equal(
    (
      await removalOverlap(
        room,
        raceSql(competing),
        raceSql({ ...competing, p_command_id: randomUUID() }),
      )
    ).ok,
    false,
    'Concurrent stale assignment rejected',
  );
  assert.equal(
    Number(sql(`select count(*) from public.safety_removal_history where case_id='${id}'`)),
    Number(count) + 1,
  );
  assert.equal(send(command('escalate')).ok, false, 'Only current owner escalates');
  const begin = command('reviewing');
  assert.equal(send(begin, staff(2)).ok, true);
  const info = command('needs_information');
  assert.equal(
    send(
      {
        ...info,
        p_input: { ...info.p_input, message: 'Please provide the exact synthetic location.' },
      },
      staff(2),
    ).ok,
    true,
  );
  const question = sql(
    `select id from public.safety_removal_history where case_id='${id}' and action='needs_information'`,
  );
  const waiting = state();
  const escalation = command('escalate');
  assert.equal(send(escalation, staff(2)).ok, true);
  assert.equal(send(escalation, staff(2)).ok, true, 'Escalation identical retry');
  assert.equal(send(command('escalate'), staff(2)).ok, false, 'No duplicate escalation');
  assert.equal(state().assigned_to, waiting.assigned_to);
  assert.equal(state().deadline_at, waiting.deadline_at);
  assert.equal(state().state, 'needs_information');
  assert.equal(state().queue, waiting.queue);
  assert.equal(state().priority, 'critical');
  assert.deepEqual(state().request, waiting.request);
  for (const action of ['reviewing', 'needs_information', 'removed', 'not_actionable']) {
    const input = command(action);
    assert.equal(
      send(
        {
          ...input,
          p_input: { ...input.p_input, message: 'Synthetic response with sufficient detail.' },
        },
        staff(2),
      ).ok,
      false,
      action,
    );
  }
  assert.equal(
    send(command('assign', staff(1)), staff(2)).ok,
    true,
    'Owner can reassign while waiting',
  );
  assert.equal(state().state, 'needs_information');
  assert.equal(send(command('assign'), staff(1)).ok, false, 'Cannot unassign');
  sql(`update public.admin_employees set status='disabled' where id='${staff(2)}'`);
  assert.equal(send(command('assign', staff(2))).ok, false, 'Inactive target denied');
  sql(
    `update public.admin_employees set status='active' where id='${staff(2)}';update public.safety_removal_cases set queue='restricted_safety' where id='${id}'`,
  );
  assert.equal(send(command('assign', staff(2))).ok, false, 'Restricted permission enforced');
  const detail = call(staff(1), 'get_admin_safety_conversation_v1', { p_id: id });
  assert.equal(detail.ok, true);
  assert.equal(detail.result.owner_name, 'Test persona 1');
  assert.ok(
    detail.result.history.some(
      (h: { action: string; next_owner_name: string }) =>
        h.action === 'reassigned' && h.next_owner_name === 'Test persona 1',
    ),
  );
  sql(`set role service_role;set request.jwt.claims='{"role":"service_role"}';
    select public.reply_safety_removal_v1('${id}','${'a'.repeat(64)}','${question}','${randomUUID()}','The synthetic location is now supplied.');`);
  assert.equal(state().state, 'reviewing');
  assert.equal(state().assigned_to, staff(1));
  assert.ok(state().workflow_escalated_at);
  assert.equal(state().deadline_at, waiting.deadline_at);
  const close = command('not_actionable');
  assert.equal(
    send({
      ...close,
      p_input: { ...close.p_input, message: 'Synthetic request resolved without removal.' },
    }).ok,
    true,
  );
  assert.equal(send(command('assign', staff(2))).ok, false, 'Closed assignment denied');
  assert.equal(send(command('escalate')).ok, false, 'Closed escalation denied');
  for (const role of ['anon', 'authenticated', 'service_role']) {
    assert.throws(() => sql(`set role ${role};select public.admin_safety_assignment_v1('${id}')`));
    assert.throws(() =>
      sql(
        `set role ${role};select safety_ownership_private.command('${id}',1,'${randomUUID()}','{}')`,
      ),
    );
  }
  const retained = sql(
    `select jsonb_agg(to_jsonb(h) order by id) from public.safety_removal_history h where case_id='${id}'`,
  );
  sql(source('supabase/overlays/safety_removal_ownership_v1.rollback.sql'));
  assert.equal(
    sql(
      `select jsonb_agg(to_jsonb(h) order by id) from public.safety_removal_history h where case_id='${id}'`,
    ),
    retained,
  );
  assert.equal(send(command('assign', staff(1))).ok, false);
  assert.equal(fingerprint(), before);
  assert.equal(sql('select count(*) from public.safety_removal_alerts'), '0', 'No notifications');
  console.log(
    'PASS removal ownership/escalation: permissions, waiting-state protection, exact retries, history, reply, closure, member isolation and retaining rollback.',
  );
} finally {
  room.stop();
}
