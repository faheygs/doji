// Owned network-disabled PostgreSQL only. Never accepts a hosted target.
import assert from 'node:assert/strict';
import { createCleanRoom } from './database/clean-room.mts';
import { installDevelopmentBase } from './database/admin-development-fixture.mts';
import { source } from './database/integration.mts';

assert.equal(process.argv.length, 2);
const room = createCleanRoom();
const sql = (body: string) =>
  room.sql('set role postgres;set search_path=public,extensions;\n' + body);
const id = (n: number) => `99510000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const token = 'a'.repeat(64);
const service = (body: string) =>
  sql(`set role service_role;set request.jwt.claims='{"role":"service_role"}';${body}`);
const read = () =>
  JSON.parse(service(`select public.get_safety_removal_conversation_v1('${id(1)}','${token}');`));
const reply = (
  body = 'Here is the exact synthetic location.',
  key = id(3),
  request = id(2),
  hash = token,
) =>
  service(
    `select public.reply_safety_removal_v1('${id(1)}','${hash}','${request}','${key}','${body}');`,
  );
try {
  await room.start();
  await installDevelopmentBase(room);
  sql(source('supabase/overlays/safety_removal_conversation_v1.sql'));
  sql(source('supabase/overlays/safety_removal_reply_workflow_v1.sql'));
  assert.throws(read, /./, 'disabled contract denies reads');
  sql(`update safety_conversation_private.settings set enabled=true;
   insert into public.safety_removal_cases(id,token_hash,request_hash,request,queue,priority,state,assigned_to,deadline_at)
   values('${id(1)}','${token}','synthetic','{"name":"Synthetic requester","contact":"test@test.invalid","statement":"private complaint"}',
   'restricted_safety','critical','needs_information','${id(9)}','2030-01-01T00:00:00Z');
   insert into public.safety_removal_history(id,case_id,action,internal_note,public_message)
   values('${id(2)}','${id(1)}','needs_information','private internal rationale','Please identify the exact item.');`);
  const before = read();
  assert.equal(before.request_id, id(2));
  assert.equal(before.messages[0].body, 'Please identify the exact item.');
  for (const action of ['reviewing', 'needs_information', 'not_actionable', 'removed', 'create_report']) {
    assert.throws(() => sql(`set request.jwt.claims='{"sub":"${id(9)}","role":"doji_employee","aal":"aal2"}';
      select safety_conversation_private.require_staff_action(c,'${action}') from public.safety_removal_cases c where id='${id(1)}';`), /./);
  }
  assert.ok(!JSON.stringify(before).includes('private'));
  assert.throws(() => reply('Valid reply', id(3), id(2), 'b'.repeat(64)), /./, 'receipt binding');
  assert.throws(() => reply('   '), /./, 'blank reply');
  assert.throws(() => reply('x'.repeat(3001)), /./, 'length bound');
  assert.throws(() => reply('Valid reply', id(3), id(4)), /./, 'question binding');
  for (const role of ['anon', 'authenticated', 'doji_employee']) {
    assert.throws(
      () =>
        sql(`set role ${role};set request.jwt.claims='{"role":"${role}"}';
     select public.reply_safety_removal_v1('${id(1)}','${token}','${id(2)}','${id(3)}','No unauthorized reply');`),
      /./,
    );
    assert.throws(
      () => sql(`set role ${role};select * from safety_conversation_private.replies;`),
      /./,
    );
  }
  const saved = reply();
  assert.equal(reply(), saved, 'identical replay preserves receipt');
  assert.throws(() => reply('Changed response'), /./, 'changed replay denied');
  assert.throws(() => reply('Second response', id(4)), /./, 'one reply per request');
  const after = read();
  assert.equal(after.state, 'reviewing');
  assert.equal(after.request_id, null);
  assert.equal(after.messages.length, 2);
  assert.equal(after.messages[1].sender, 'requester');
  sql(`set request.jwt.claims='{"sub":"${id(9)}","role":"doji_employee","aal":"aal2"}';
    select safety_conversation_private.require_staff_action(c,'needs_information') from public.safety_removal_cases c where id='${id(1)}';`);
  assert.throws(() => sql(`set request.jwt.claims='{"sub":"${id(8)}","role":"doji_employee","aal":"aal2"}';
    select safety_conversation_private.require_staff_action(c,'not_actionable') from public.safety_removal_cases c where id='${id(1)}';`), /./);
  const state = JSON.parse(
    sql(`select jsonb_build_object('deadline',deadline_at,'owner',assigned_to,'revision',revision,
   'complaint',request->>'statement') from public.safety_removal_cases where id='${id(1)}';`),
  );
  assert.equal(state.deadline, '2030-01-01T00:00:00+00:00');
  assert.equal(state.owner, id(9));
  assert.equal(state.revision, 2);
  assert.equal(state.complaint, 'private complaint');
  assert.equal(
    sql(
      `select count(*) from public.safety_removal_history where case_id='${id(1)}' and action='requester_replied';`,
    ),
    '1',
  );
  sql(`update public.safety_removal_cases set state='needs_information';
   insert into public.safety_removal_history(id,case_id,action,public_message)
   values('${id(5)}','${id(1)}','needs_information','Please clarify the second question.');`);
  assert.throws(
    () => reply('Old question reply', id(6)),
    /./,
    'old question cannot satisfy newer request',
  );
  assert.equal(read().request_id, id(5));
  reply('Second question answer', id(6), id(5));
  sql(`update public.safety_removal_cases set state='not_actionable',closed_at=now();`);
  assert.throws(() => reply('Closed case reply', id(7), id(5)), /./);
  sql(source('supabase/overlays/safety_removal_conversation_v1.rollback.sql'));
  sql(source('supabase/overlays/safety_removal_reply_workflow_v1.rollback.sql'));
  assert.throws(read, /./);
  assert.throws(() => reply(), /./);
  assert.equal(sql('select count(*) from safety_conversation_private.replies;'), '2');
  assert.equal(sql('select count(*) from public.safety_removal_alerts;'), '0');
  console.log(
    'PASS: receipt authorization, question binding, replay, state/deadline/owner preservation, private projection and retaining rollback.',
  );
} finally {
  room.stop();
}
