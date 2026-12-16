import test from 'node:test';
import assert from 'node:assert/strict';
import { createEmployeeApplicationAdapter } from '../infra/portal-identity/employee-application-adapter.mts';
import { createEmployeeResources } from '../infra/portal-identity/employee-resources.mts';
import { employeeAccessContracts, employeeAccessSql } from '../infra/portal-identity/employee-access-contracts.mts';
import { testEmployee as actor } from './employee-test-fixtures.mts';

const id = '10000000-0000-4000-8000-000000000001';
const own = `staff:access:${id}`;
const signal = () => AbortSignal.timeout(1000);
test('active employee search is a gated, bounded private contract', async () => {
  const app = createEmployeeApplicationAdapter(async (_role, sql, args) => {
    assert.equal(sql, employeeAccessSql);
    assert.equal(args[5], 'employee_access_directory_v2');
    assert.deepEqual(JSON.parse(String(args[6])), { p_search: 'reviewer', p_after: null, p_ids: null });
    return { items: [], hasMore: false };
  }, { employeeAccessEnabled: true });
  await app.command(actor, { name: 'employee_access_directory_v2', args: { p_search: 'reviewer' } }, signal());
  await assert.rejects(app.command(actor, { name: 'employee_access_directory_v2', args: { p_search: 'reviewer', include_private: true } }, signal()), { status: 400 });
});
test('access bridge is gated, exact and employee-only', async () => {
  let calls = 0;
  const execute = async (role: string, sql: string, parameters: readonly unknown[]) => {
    calls++;
    assert.equal(role, 'doji_employee_application');
    assert.equal(sql, employeeAccessSql);
    assert.equal(parameters[5], 'employee_access_snapshot_v1');
    assert.equal(parameters[6], '{}');
    return { items: [], groups: [] };
  };
  const closed = createEmployeeApplicationAdapter(execute);
  const open = createEmployeeApplicationAdapter(execute, { employeeAccessEnabled: true });
  await assert.rejects(closed.command(actor, { name: 'employee_access_snapshot_v1', args: {} }, signal()), { status: 403 });
  await open.command(actor, { name: 'employee_access_snapshot_v1', args: {} }, signal());
  await assert.rejects(open.command(actor, { name: 'employee_access_snapshot_v1', args: { roles: ['super_admin'] } }, signal()), { status: 400 });
  assert.equal(calls, 1);
  assert.equal(Object.isFrozen(employeeAccessContracts.employee_access_command_v1), true);
});
function resource(channels: unknown, admin = false, drift = false) {
  let signed: unknown;
  let checks = 0;
  const app = createEmployeeResources({
    authorize: async () => ({ user_id: id, capabilities: {
      moderation_read: false, operator_manage: admin && !(drift && checks++ > 0),
    } }),
    command: async () => channels,
  }, {
    employeeAccessEnabled: true,
    storageOrigin: 'https://abcdefghijklmnopqrst.supabase.co',
    signStorage: async () => { throw Error('No storage allowed'); },
    signRealtime: async value => { signed = value; return value; },
  });
  return { run: () => app.command(actor, { name: 'portal_realtime_token_v1', args: {} }, signal()), signed: () => signed };
}
test('access-only employee gets own hints, never moderation or directory', async () => {
  const f = resource([own]); await f.run();
  assert.deepEqual(f.signed(), { clientId: id, ttl: 900000, capability: { [own]: ['subscribe'] } });
  for (const channels of [[], ['*'], [own, own], [own, 'staff:access:directory'], ['staff:access:20000000-0000-4000-8000-000000000002']]) {
    const denied = resource(channels);
    await assert.rejects(denied.run()); assert.equal(denied.signed(), undefined);
  }
});
test('manager receives directory hints but signing never returns a stale grant', async () => {
  await resource([own, 'staff:access:directory'], true).run();
  await assert.rejects(resource([own, 'staff:access:directory'], true, true).run());
});
