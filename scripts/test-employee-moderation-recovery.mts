import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createEmployeeModerationRecovery,
  employeeRecoverySql,
} from '../infra/portal-identity/employee-moderation-recovery.mts';
import {
  employeeSharedStagingClient,
  employeeSharedIssuerClient,
  employeeStagingProject,
} from '../infra/portal-identity/employee-contracts.mts';
import type { PortalExecute } from '../infra/portal-identity/employee-contracts.mts';
import { testEmployee } from './employee-test-fixtures.mts';
const actor = {
  ...testEmployee,
  audience: employeeSharedStagingClient,
  issuer: `https://api.workos.com/user_management/${employeeSharedIssuerClient}`,
  expiresAtSeconds: Date.now() / 1000 + 3600,
};
const enabled = { enabled: true, environment: 'staging', project: employeeStagingProject };
const input = { action: 'read', kind: 'report', id: '99770000-0000-4000-8000-000000000001' };
const signal = () => new AbortController().signal;
test('recovery fails closed outside its explicit fixed Staging gate', async () => {
  let calls = 0;
  for (const options of [
    {},
    { ...enabled, environment: 'production' },
    { ...enabled, project: 'wrong' },
  ]) {
    await assert.rejects(
      createEmployeeModerationRecovery(async () => {
        calls++;
      }, options)(actor, input, signal()),
      { status: 403 },
    );
  }
  assert.equal(calls, 0);
});
test('recovery uses verified employee identity, fixed SQL, and no automatic command retry', async () => {
  const calls: Parameters<PortalExecute>[] = [];
  const recovery = createEmployeeModerationRecovery(async (...args) => {
    calls.push(args);
    return { intent: null };
  }, enabled);
  assert.deepEqual(await recovery(actor, input, signal()), { intent: null });
  assert.equal(calls.length, 2);
  assert.equal(calls[1]![1], employeeRecoverySql);
  assert.deepEqual(calls[1]![2], [
    actor.issuer,
    actor.audience,
    actor.subject,
    actor.sessionId,
    true,
    'read',
    'report',
    input.id,
    null,
    null,
    null,
  ]);
  calls.length = 0;
  await assert.rejects(recovery({ ...actor, mfaVerified: false } as never, input, signal()), {
    status: 403,
  });
  await assert.rejects(recovery({ ...actor, audience: 'client_wrong' }, input, signal()), {
    status: 403,
  });
  await assert.rejects(recovery({ ...actor, expiresAtSeconds: 0 }, input, signal()), {
    status: 401,
  });
  assert.equal(calls.length, 0);
});
test('unknown responses stay uncertain without exposing private error details or replaying', async () => {
  let calls = 0;
  const recovery = createEmployeeModerationRecovery(async () => {
    if (++calls === 2) throw Error('private payload');
    return {};
  }, enabled);
  await assert.rejects(
    recovery(actor, { ...input, action: 'execute', requestId: input.id }, signal()),
    { status: 503, message: 'Decision recovery unavailable' },
  );
  assert.equal(calls, 2);
});
test('invalid recovery requests never reach SQL', async () => {
  let calls = 0;
  const recovery = createEmployeeModerationRecovery(async () => {
    calls++;
    return {};
  }, enabled);
  for (const value of [
    { ...input, actorId: input.id },
    { ...input, id: 'bad' },
    { ...input, kind: 'business' },
    { ...input, requestId: input.id },
    { ...input, action: 'execute' },
    { ...input, action: 'execute', requestId: input.id, args: {} },
    {
      ...input,
      action: 'prepare',
      requestId: input.id,
      name: 'x',
      args: { text: 'x'.repeat(16001) },
    },
  ])
    await assert.rejects(recovery(actor, value, signal()), { status: 400 });
  assert.equal(calls, 0);
});
test('aborted and newly expired sessions cannot release protected recovery data', async () => {
  const mutable = { ...actor };
  const controller = new AbortController();
  let calls = 0;
  const recovery = createEmployeeModerationRecovery(async () => {
    if (++calls === 2) mutable.expiresAtSeconds = 0;
    return {};
  }, enabled);
  await assert.rejects(recovery(mutable, input, controller.signal), { status: 401 });
  controller.abort();
  await assert.rejects(recovery(actor, input, controller.signal), { status: 503 });
  assert.equal(calls, 2);
});

test('prepare preserves exact payload and a failed authorization never executes a decision', async () => {
  const calls: Parameters<PortalExecute>[] = [];
  const recovery = createEmployeeModerationRecovery(async (...args) => {
    calls.push(args);
    return {};
  }, enabled);
  const args = { p_reason: 'Original reason', p_idempotency_key: input.id };
  await recovery(
    actor,
    { ...input, action: 'prepare', requestId: input.id, name: 'admin_decide_report_v3', args },
    signal(),
  );
  assert.equal(calls[1]![2][10], JSON.stringify(args));
  for (const error of [
    { code: '42501', status: 403 },
    { code: '22023', status: 400 },
    { code: 'PT409', status: 409 },
    { code: 'unrecognized', status: 503 },
  ]) {
    let count = 0;
    const denied = createEmployeeModerationRecovery(async () => {
      count++;
      throw Object.assign(Error('Private detail must not escape'), { code: error.code });
    }, enabled);
    await assert.rejects(denied(actor, input, signal()), {
      status: error.status,
      message: 'Decision recovery unavailable',
    });
    assert.equal(count, 1);
  }
});

test('cyclic payloads, missing action data and expiry during authorization fail closed', async () => {
  const circular: Record<string, unknown> = {};
  circular.self = circular;
  const recovery = createEmployeeModerationRecovery(async () => ({}), enabled);
  for (const invalid of [
    null,
    { ...input, action: 'invalid' },
    { ...input, action: 'prepare', requestId: input.id, args: {} },
    { ...input, action: 'prepare', requestId: input.id, name: 'x', args: circular },
  ])
    await assert.rejects(recovery(actor, invalid, signal()), { status: 400 });
  const mutable = { ...actor };
  let calls = 0;
  const expires = createEmployeeModerationRecovery(async () => {
    calls++;
    mutable.expiresAtSeconds = 0;
    return {};
  }, enabled);
  await assert.rejects(expires(mutable, input, signal()), { status: 401 });
  assert.equal(calls, 1);
});
