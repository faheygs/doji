import test from 'node:test';
import assert from 'node:assert/strict';
import { employeeRouteContracts } from '../infra/portal-identity/employee-route-contracts.mts';
import {
  createEmployeeApplicationAdapter,
  employeeOperations,
} from '../infra/portal-identity/employee-application-adapter.mts';
import type { PortalExecute } from '../infra/portal-identity/employee-contracts.mts';
import { testEmployee as actor, present, testRecord } from './employee-test-fixtures.mts';
const parse = (value: unknown): unknown => {
  assert.equal(typeof value, 'string');
  if (typeof value !== 'string') throw Error('Expected JSON parameter');
  return JSON.parse(value);
};
const signal = () => AbortSignal.timeout(2000);
test('workflow monitoring uses only its fixed employee bridge with empty arguments', async () => {
  let calls = 0;
  const adapter = createEmployeeApplicationAdapter(async (role, sql, params) => {
    calls++;
    assert.equal(role, 'doji_employee_application');
    assert.equal(
      sql,
      'select portal_identity_private.employee_workflow_health_rpc_v1($1,$2,$3,$4,$5,$6,$7::jsonb) as result',
    );
    assert.equal(params[5], 'get_admin_workflow_health_v1');
    assert.equal(params[6], '{}');
    return { enabled: true };
  });
  await adapter.command(actor, { name: 'get_admin_workflow_health_v1', args: {} }, signal());
  await assert.rejects(
    adapter.command(
      actor,
      { name: 'get_admin_workflow_health_v1', args: { user: 'other' } },
      signal(),
    ),
    { status: 400 },
  );
  await assert.rejects(
    Reflect.apply(adapter.command, adapter, [
      { ...actor, mfaVerified: false },
      { name: 'get_admin_workflow_health_v1', args: {} },
      signal(),
    ]),
    { status: 403 },
  );
  assert.equal(calls, 1);
});

test('shared directory accepts only the configured issuer and application audience', async () => {
  const identity = { clientId: 'client_stage', issuerClientId: 'client_directory' };
  const shared = {
    ...actor,
    audience: identity.clientId,
    issuer: `https://api.workos.com/user_management/${identity.issuerClientId}`,
  };
  let calls = 0;
  const adapter = createEmployeeApplicationAdapter(
    async (_role, _sql, params) => {
      calls++;
      assert.deepEqual(params.slice(0, 2), [shared.issuer, shared.audience]);
      return { user_id: 'staging-only' };
    },
    { identity },
  );
  identity.clientId = 'client_mutated';
  assert.deepEqual(await adapter.authorize(shared, signal()), { user_id: 'staging-only' });
  for (const patch of [
    { audience: 'client_directory' },
    { audience: 'client_mutated' },
    { issuer: 'https://api.workos.com/user_management/client_stage' },
    { mfaVerified: false },
  ])
    await assert.rejects(
      Reflect.apply(adapter.authorize, adapter, [{ ...shared, ...patch }, signal()]),
      { status: 403 },
    );
  assert.equal(calls, 1);
  await assert.rejects(
    createEmployeeApplicationAdapter(async () => true).authorize(shared, signal()),
    { status: 403 },
  );
  for (const invalid of [{ clientId: '' }, { clientId: 'client_stage', issuerClientId: 'invalid' }])
    assert.throws(() => createEmployeeApplicationAdapter(async () => true, { identity: invalid }), {
      status: 503,
    });
});
test('session uses fixed role, SQL and verified subject, not browser ID', async () => {
  const calls: Parameters<PortalExecute>[] = [];
  const a = createEmployeeApplicationAdapter(async (...args) => {
    calls.push(args);
    return { user_id: 'resolved' };
  });
  assert.deepEqual(await a.authorize(actor, signal()), { user_id: 'resolved' });
  const first = present(calls[0]);
  assert.equal(first[0], 'doji_employee_application');
  assert.equal(
    first[1],
    'select portal_identity_private.employee_rpc_v1($1,$2,$3,$4,$5,$6,$7::jsonb) as result',
  );
  assert.deepEqual(first[2], [
    actor.issuer,
    actor.audience,
    actor.subject,
    actor.sessionId,
    true,
    'get_admin_portal_session_v3',
    '{}',
  ]);
});
for (const [label, patch] of Object.entries({
  business: { realm: 'business' },
  noMfa: { mfaVerified: false },
  wrongIssuer: { issuer: 'https://attacker.invalid' },
  badSubject: { subject: 'uuid' },
  badSession: { sessionId: 'session_;sql' },
  badAudience: { audience: 'member' },
}))
  test(`rejects ${label} before SQL`, async () => {
    const a = createEmployeeApplicationAdapter(() => assert.fail('must not execute'));
    await assert.rejects(Reflect.apply(a.authorize, a, [{ ...actor, ...patch }, signal()]), {
      status: 403,
    });
  });
for (const name of [
  'delete_account',
  'resolve_identity',
  'constructor',
  '__proto__',
  'get_admin_portal_session_v3;select 1',
])
  test(`rejects operation ${name}`, async () => {
    const a = createEmployeeApplicationAdapter(() => assert.fail('must not execute'));
    await assert.rejects(a.command(actor, { name, args: {} }, signal()), { status: 403 });
  });
test('rejects caller claim/ID injection and missing fields', async () => {
  const a = createEmployeeApplicationAdapter(() => assert.fail('must not execute'));
  for (const args of [{ sub: 'victim' }, { p_report_id: 'x', actor_id: 'victim' }, {}])
    await assert.rejects(a.command(actor, { name: 'get_admin_report_case_v3', args }, signal()), {
      status: 400,
    });
});
test('each allowlisted command preserves one SQL call and arguments', async () => {
  for (const [name, fields] of Object.entries(employeeOperations)) {
    let count = 0;
    const args = Object.fromEntries(fields.map((k) => [k, null]));
    const a = createEmployeeApplicationAdapter(
      async (_role, _sql, p) => {
        count++;
        assert.equal(p[5], name);
        assert.deepEqual(parse(p[6]), args);
        return true;
      },
      { monitorHistoryEnabled: true, mobileWorkflowReadsEnabled: true, moderationWorkflowEnabled: true, employeeAccessEnabled: true, employeeHrEnabled: true, employeeDirectoryEnabled: true },
    );
    assert.equal(await a.command(actor, { name, args }, signal()), true);
    assert.equal(count, 1);
  }
});
test('sanitizes database error details', async () => {
  for (const [code, status] of [
    ['42501', 403],
    ['PT409', 409],
    ['23505', 503],
  ]) {
    const a = createEmployeeApplicationAdapter(() => {
      throw Object.assign(Error('secret database body'), { code });
    });
    await assert.rejects(
      a.authorize(actor, signal()),
      (e: unknown) =>
        testRecord(e).status === status && e instanceof Error && !e.message.includes('secret'),
    );
  }
});
test('aborted request never starts SQL', async () => {
  const a = createEmployeeApplicationAdapter(() => assert.fail('must not execute'));
  await assert.rejects(a.authorize(actor, AbortSignal.abort()), { status: 503 });
});

test('omitted optional arguments use captured RPC defaults, not invented values', async () => {
  for (const [name, contract] of Object.entries(employeeRouteContracts)) {
    const required = Object.fromEntries(
      contract.fields.filter((k) => !Object.hasOwn(contract.defaults, k)).map((k) => [k, null]),
    );
    const a = createEmployeeApplicationAdapter(async (_role, _sql, p) => parse(p[6]));
    assert.deepEqual(await a.command(actor, { name, args: required }, signal()), {
      ...contract.defaults,
      ...required,
    });
  }
});
test('invalid typed arguments and unbounded requests are rejected before SQL', async () => {
  const a = createEmployeeApplicationAdapter(() => assert.fail('must not execute'));
  const cases = [
    ['get_admin_report_case_v3', { p_report_id: 'not-a-uuid' }],
    ['get_admin_event_health_history_v1', { p_limit: 51 }],
    ['get_admin_event_health_history_v1', { p_limit: 0 }],
    ['get_admin_event_health_history_v1', { p_limit: 1.5 }],
    ['get_admin_event_health_history_v1', { p_limit: '10' }],
    ['get_admin_safety_removals_v1', { p_closed: 'false' }],
    ['get_admin_audit_page_v2', { p_before_occurred_at: 'invalid' }],
    ['get_admin_audit_page_v2', { p_search: 'x'.repeat(17000) }],
    ['get_admin_audit_page_v2', { p_search: 'x\0y' }],
  ] as const;
  for (const [name, args] of cases)
    await assert.rejects(a.command(actor, { name, args }, signal()), { status: 400 });
});
test('contracts and nested defaults cannot be changed by a consumer', () => {
  assert.throws(() => {
    const defaults = present(employeeRouteContracts.get_admin_event_health_history_v1).defaults;
    Object.defineProperty(defaults, 'p_limit', { value: 500 });
  }, TypeError);
  assert.throws(() => {
    Reflect.apply(Array.prototype.push, present(employeeOperations.get_admin_portal_session_v3), [
      'sub',
    ]);
  }, TypeError);
});

test('incomplete employee proof and missing transport fail before SQL', async () => {
  assert.throws(() => Reflect.apply(createEmployeeApplicationAdapter, undefined, [null]), {
    status: 503,
  });
  const adapter = createEmployeeApplicationAdapter(() => assert.fail('No SQL'));
  for (const key of ['subject', 'sessionId', 'audience'])
    await assert.rejects(
      Reflect.apply(adapter.authorize, adapter, [{ ...actor, [key]: undefined }, signal()]),
      { status: 403 },
    );
  await assert.rejects(Reflect.apply(adapter.command, adapter, [actor, null, signal()]), {
    status: 403,
  });
});

test('compose validates structured input and sanitizes definite rejection versus uncertainty', async () => {
  const command = {
    name: 'admin_announcement_compose_v1',
    args: {
      p_action: 'save_draft',
      p_id: null,
      p_version: null,
      p_request_id: null,
      p_input: { title: 'Synthetic draft' },
    },
  };
  const calls: Parameters<PortalExecute>[] = [];
  const adapter = createEmployeeApplicationAdapter(
    async (...args) => {
      calls.push(args);
      return true;
    },
    { announcementComposeEnabled: true },
  );
  assert.equal(await adapter.command(actor, command, signal()), true);
  assert.match(present(calls[0])[1], /employee_announcement_rpc_v1/);
  await assert.rejects(
    adapter.command(
      actor,
      { ...command, args: { ...command.args, p_input: 'not an object' } },
      signal(),
    ),
    { status: 400 },
  );
  assert.equal(calls.length, 1);
  for (const [error, status] of [
    [{ code: 'P0001' }, 400],
    [{ code: '40001' }, 409],
    ['private error', 503],
  ] as const) {
    const failing = createEmployeeApplicationAdapter(
      async () => {
        throw error;
      },
      { announcementComposeEnabled: true },
    );
    await assert.rejects(failing.command(actor, command, signal()), {
      status,
      message: 'Employee operation unavailable',
    });
  }
  const adapterWithoutSignal = createEmployeeApplicationAdapter(() => assert.fail('No SQL'), {
    announcementComposeEnabled: true,
  });
  await assert.rejects(
    Reflect.apply(adapterWithoutSignal.command, adapterWithoutSignal, [actor, command, undefined]),
    { status: 503 },
  );
});
