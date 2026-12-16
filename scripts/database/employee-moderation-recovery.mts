import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { source, quote } from './integration.mts';
import { developmentFixtureId as staff } from './admin-development-fixture.mts';
import { removalOverlap } from './safety-ownership-race.mts';
import type { TestRoom } from './contracts.mts';
import { verifyRecoveryDecisionFamilies } from './employee-recovery-decisions.mts';

// Only called from the owned network-disabled closeout database.
export async function verifyEmployeeModerationRecovery(
  room: TestRoom,
  sql: (s: string) => string,
  member: string,
) {
  const client = 'client_01M3T5GJM7JZVQQ7CGHNJD0QMZ';
  const id = (n: number) => `99770000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  const fingerprint = () =>
    sql(`select md5(string_agg(pg_get_functiondef(p.oid)||coalesce(p.proacl::text,''),'' order by p.oid))
    from pg_proc p where p.prokind='f' and p.pronamespace in ('public'::regnamespace,'auth'::regnamespace,'storage'::regnamespace)`);
  const before = fingerprint();
  sql(source('supabase/overlays/employee_moderation_recovery_v1.sql'));
  assert.equal(fingerprint(), before);
  const expression = (
    action: string,
    kind: string,
    record: string,
    key: string | null = null,
    name: string | null = null,
    args: unknown = null,
    subject = 'user_dev_1',
    mfa = true,
  ) =>
    `portal_identity_private.employee_moderation_recovery_v1(${quote(`https://api.workos.com/user_management/${client}`)},
      '${client}',${quote(subject)},'session_recovery',${mfa},${quote(action)},${quote(kind)},${quote(record)},
      ${key ? quote(key) : 'null'},${name ? quote(name) : 'null'},${args === null ? 'null' : quote(JSON.stringify(args)) + '::jsonb'})`;
  const invoke = (...args: Parameters<typeof expression>) =>
    JSON.parse(sql(`set role doji_employee_application;select ${expression(...args)};`));
  sql(`insert into public.reports(id,reporter_id,reported_user_id,target_kind,reason,reason_detail,notes)
    select ('99770000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'${member}','${member}','account','spam_scam','spam','Synthetic recovery complaint'
    from generate_series(1,4)n;
    insert into public.admin_report_triage(report_id,assigned_to,assigned_at)
    select id,'${staff(1)}',now() from public.reports where id between '${id(1)}' and '${id(4)}'
    on conflict(report_id) do update set assigned_to=excluded.assigned_to,assigned_at=excluded.assigned_at;`);
  assert.throws(() => invoke('read', 'report', id(1)), /Recovery unavailable/);
  sql('update portal_identity_private.moderation_recovery_settings set enabled=true');
  assert.throws(() => invoke('read', 'report', id(99)), /not found/);
  const key = randomUUID();
  const payload = {
    p_report_id: id(1),
    p_action: 'no_violation',
    p_policy_code: 'no_violation',
    p_severity: 'none',
    p_reason: 'Synthetic recovery decision rationale',
    p_user_notice: 'Synthetic recovery closure notice',
    p_account_action: null,
    p_restriction_days: null,
    p_idempotency_key: key,
  };
  const command = 'admin_decide_report_v3';
  assert.equal(invoke('read', 'report', id(1)).intent, null);
  const prepared = invoke('prepare', 'report', id(1), key, command, payload);
  assert.equal(prepared.intent.state, 'prepared');
  assert.equal(
    sql(`select count(*) from public.moderation_decisions where report_id='${id(1)}'`),
    '0',
  );
  assert.deepEqual(invoke('prepare', 'report', id(1), key, command, payload), prepared);
  // New DB connections model a document losing all its memory; no browser data is needed.
  assert.deepEqual(invoke('read', 'report', id(1)), prepared);
  assert.throws(
    () =>
      invoke('prepare', 'report', id(1), key, command, { ...payload, p_reason: 'Changed reason' }),
    /immutable/,
  );
  const another = randomUUID();
  assert.throws(
    () =>
      invoke('prepare', 'report', id(1), another, command, {
        ...payload,
        p_idempotency_key: another,
      }),
    /existing recovery/,
  );
  assert.throws(
    () => invoke('prepare', 'report', id(2), key, command, payload),
    /identity mismatch/,
  );
  assert.throws(() => invoke('acknowledge', 'report', id(1), key), /unresolved/);
  assert.throws(() => invoke('read', 'report', id(1), null, null, null, 'user_dev_1', false), /./);
  assert.throws(() => invoke('read', 'report', id(1), null, null, null, 'user_unknown'), /./);
  assert.throws(() => invoke('execute', 'report', id(1), key, command, payload), /Stored intent/);
  // Two real simultaneous calls serialize on the retained intent and return one receipt.
  const execute = `set local role doji_employee_application;select jsonb_build_object('ok',true,'result',${expression('execute', 'report', id(1), key)});`;
  const raced = await removalOverlap(room, execute, execute);
  assert.equal(raced.ok, true);
  const confirmed = invoke('read', 'report', id(1));
  assert.equal(confirmed.intent.state, 'confirmed');
  assert.deepEqual(raced.result, confirmed);
  assert.deepEqual(invoke('execute', 'report', id(1), key), confirmed);
  assert.equal(
    sql(`select count(*) from public.moderation_decisions where report_id='${id(1)}'`),
    '1',
  );
  assert.throws(() => invoke('cancel', 'report', id(1), key), /already settled/);
  // Another currently authorized reviewer sees no intent and cannot execute this actor's key.
  sql(`update public.admin_employees set status='active' where id='${staff(2)}'`);
  assert.equal(invoke('read', 'report', id(1), null, null, null, 'user_dev_2').intent, null);
  sql(`update public.admin_report_triage set queue='restricted_safety' where report_id='${id(4)}'`);
  assert.throws(() => invoke('read', 'report', id(4), null, null, null, 'user_dev_2'));
  assert.throws(
    () => invoke('execute', 'report', id(1), key, null, null, 'user_dev_2'),
    /unavailable/,
  );
  sql(`update public.admin_employees set status='disabled' where id='${staff(1)}'`);
  assert.throws(() => invoke('read', 'report', id(1)), /./);
  sql(`update public.admin_employees set status='active' where id='${staff(1)}'`);
  invoke('acknowledge', 'report', id(1), key);
  assert.equal(invoke('read', 'report', id(1)).intent, null);
  const cancelledKey = randomUUID();
  invoke('prepare', 'report', id(2), cancelledKey, command, {
    ...payload,
    p_report_id: id(2),
    p_idempotency_key: cancelledKey,
  });
  assert.equal(invoke('cancel', 'report', id(2), cancelledKey).intent.state, 'cancelled');
  assert.equal(invoke('execute', 'report', id(2), cancelledKey).intent.state, 'cancelled');
  assert.equal(
    sql(`select count(*) from public.moderation_decisions where report_id='${id(2)}'`),
    '0',
  );
  const reassignedKey = randomUUID();
  invoke('prepare', 'report', id(2), reassignedKey, command, {
    ...payload,
    p_report_id: id(2),
    p_idempotency_key: reassignedKey,
  });
  sql(`update public.admin_report_triage set assigned_to='${staff(2)}' where report_id='${id(2)}'`);
  assert.equal(invoke('execute', 'report', id(2), reassignedKey).intent.state, 'rejected');
  assert.equal(invoke('read', 'report', id(2)).intent.rejection, '42501');
  assert.equal(
    sql(`select count(*) from public.moderation_decisions where report_id='${id(2)}'`),
    '0',
  );
  // A typed validation rejection is durable, not a fresh key or raw exception text.
  const rejectedKey = randomUUID();
  invoke('prepare', 'report', id(3), rejectedKey, command, {
    ...payload,
    p_report_id: id(3),
    p_idempotency_key: rejectedKey,
    p_restriction_days: 'invalid',
  });
  assert.equal(invoke('execute', 'report', id(3), rejectedKey).intent.state, 'rejected');
  assert.equal(invoke('read', 'report', id(3)).intent.rejection, '22P02');
  // Unexpected database failure rolls back execution and leaves the original intent recoverable.
  const original = sql(
    `select pg_get_functiondef('portal_identity_private.employee_rpc_v1(text,text,text,text,boolean,text,jsonb)'::regprocedure)`,
  );
  const failedKey = randomUUID();
  invoke('prepare', 'report', id(4), failedKey, command, {
    ...payload,
    p_report_id: id(4),
    p_idempotency_key: failedKey,
  });
  sql(
    original.replace(
      'begin\n',
      `begin\n if p_name='admin_decide_report_v3' then raise exception using errcode='XX000',message='Synthetic transport-boundary failure';end if;\n`,
    ),
  );
  assert.throws(
    () => invoke('execute', 'report', id(4), failedKey),
    /Synthetic transport-boundary/,
  );
  sql(original);
  assert.equal(invoke('read', 'report', id(4)).intent.state, 'prepared');
  assert.equal(invoke('execute', 'report', id(4), failedKey).intent.state, 'confirmed');
  verifyRecoveryDecisionFamilies(sql, member, invoke);
  const sig =
    'portal_identity_private.employee_moderation_recovery_v1(text,text,text,text,boolean,text,text,uuid,uuid,text,jsonb)';
  for (const role of [
    'anon',
    'authenticated',
    'service_role',
    'doji_employee',
    'doji_business',
    'doji_staging_development',
  ]) {
    assert.equal(sql(`select has_function_privilege('${role}','${sig}','execute')`), 'f');
    assert.equal(
      sql(
        `select has_table_privilege('${role}','portal_identity_private.moderation_recovery_intents','select')`,
      ),
      'f',
    );
  }
  const retained = sql(
    'select jsonb_agg(to_jsonb(i) order by request_id) from portal_identity_private.moderation_recovery_intents i',
  );
  sql(source('supabase/overlays/employee_moderation_recovery_v1.rollback.sql'));
  assert.throws(() => invoke('read', 'report', id(4)), /Recovery unavailable/);
  assert.equal(
    sql(
      'select jsonb_agg(to_jsonb(i) order by request_id) from portal_identity_private.moderation_recovery_intents i',
    ),
    retained,
  );
  assert.equal(fingerprint(), before, 'No member/public/storage function or ACL changed');
  console.log(
    'PASS: durable employee intent, committed receipt, concurrent explicit retry, rejection, cancellation, revocation, member isolation and retaining rollback.',
  );
}
