import test from 'node:test';
import assert from 'node:assert/strict';
import { createEmployeeApplicationAdapter } from '../infra/portal-identity/employee-application-adapter.mts';
import { employeeDirectRoute } from '../infra/portal-identity/employee-direct-routes.mts';
import { employeeModerationContracts, employeeModerationRoutes, employeeModerationSql } from '../infra/portal-identity/employee-moderation-contracts.mts';
import { testEmployee as actor } from './employee-test-fixtures.mts';
import type { PortalExecute } from '../infra/portal-identity/employee-contracts.mts';

const id = '99560000-0000-4000-8000-000000000001';
const signal = () => new AbortController().signal;
const enabled = { moderationWorkflowEnabled: true };
const sample = (name: string) => {
  const spec = employeeModerationContracts[name]!;
  return Object.fromEntries(spec.fields.map((field, i) => [field,
    Object.hasOwn(spec.defaults, field) ? spec.defaults[field] :
      spec.types[i] === 'uuid' ? id : spec.types[i] === 'bigint' ? 1 :
        spec.types[i] === 'jsonb' ? {} : spec.types[i] === 'timestamp with time zone' ? null : 'synthetic',
  ]));
};

test('every moderation route has one frozen contract and fails closed without its gate', () => {
  assert.deepEqual(new Set(Object.values(employeeModerationRoutes)), new Set(Object.keys(employeeModerationContracts)));
  for (const [path, name] of Object.entries(employeeModerationRoutes)) {
    assert.throws(() => employeeDirectRoute(path, 'POST', {}), { status: 403 });
    assert.throws(() => employeeDirectRoute(path, 'GET', enabled), { status: 400 });
    assert.equal(employeeDirectRoute(path, 'POST', enabled), name);
    const spec = employeeModerationContracts[name]!;
    for (const object of [spec, spec.fields, spec.types, spec.defaults]) assert.ok(Object.isFrozen(object));
  }
});

for (const name of Object.keys(employeeModerationContracts)) {
  test(`${name}: fixed employee bridge, gate, MFA and argument fencing`, async () => {
    const calls: Parameters<PortalExecute>[] = [];
    const execute: PortalExecute = async (...args) => { calls.push(args); return { ok: true }; };
    const options = { moderationWorkflowEnabled: false };
    const denied = createEmployeeApplicationAdapter(execute, options);
    options.moderationWorkflowEnabled = true;
    const input = { name, args: sample(name) };
    await assert.rejects(denied.command(actor, input, signal()), { status: 403 });
    const adapter = createEmployeeApplicationAdapter(execute, enabled);
    await assert.rejects(Reflect.apply(adapter.command, adapter, [{ ...actor, mfaVerified: false }, input, signal()]), { status: 403 });
    await assert.rejects(adapter.command(actor, { name, args: { ...input.args, actor_id: id } }, signal()), { status: 400 });
    await adapter.command(actor, input, signal());
    assert.equal(calls.length, 1);
    assert.equal(calls[0]![0], 'doji_employee_application');
    assert.equal(calls[0]![1], employeeModerationSql);
    assert.deepEqual(calls[0]![2], [actor.issuer, actor.audience, actor.subject, actor.sessionId, true, name, JSON.stringify({ ...employeeModerationContracts[name]!.defaults, ...input.args })]);
  });
}

test('lost acknowledgement is sanitized and never automatically retries', async () => {
  let calls = 0;
  const adapter = createEmployeeApplicationAdapter(async () => { calls++; throw Error('private details'); }, enabled);
  const input = { name: 'admin_assign_report_v1', args: sample('admin_assign_report_v1') };
  await assert.rejects(adapter.command(actor, input, signal()), { status: 503, message: 'Employee operation unavailable' });
  assert.equal(calls, 1);
});

test('follow-up dates reject malformed and impossible days before SQL', async () => {
  let calls = 0;
  const adapter = createEmployeeApplicationAdapter(async () => { calls++; return {}; }, enabled);
  const name = 'admin_request_report_information_v1';
  for (const date of ['2026-02-29', '2026-13-01', '2026-04-31', 'tomorrow', '2026-12-14T00:00:00Z'])
    await assert.rejects(adapter.command(actor, { name, args: { ...sample(name), p_follow_up: date } }, signal()), { status: 400 });
  for (const date of [null, '2028-02-29', '2026-12-14'])
    await adapter.command(actor, { name, args: { ...sample(name), p_follow_up: date } }, signal());
  assert.equal(calls, 3);
});
