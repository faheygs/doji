import test from 'node:test';
import assert from 'node:assert/strict';
import {
  withEmployeeRecovery,
  recoveryOperation,
} from '../infra/portal-identity/employee-recovery-application.mts';
import { employeeDirectRoute } from '../infra/portal-identity/employee-direct-routes.mts';
import {
  employeeSharedStagingClient,
  employeeSharedIssuerClient,
  employeeStagingOrigin,
  employeeStagingProject,
} from '../infra/portal-identity/employee-contracts.mts';
import { testEmployee } from './employee-test-fixtures.mts';
const config = {
  moderationRecoveryEnabled: true,
  origin: employeeStagingOrigin,
  clientId: employeeSharedStagingClient,
  issuerClientId: employeeSharedIssuerClient,
  database: { projectRef: employeeStagingProject },
};
const application = {
  authorize: async () => ({ allowed: true }),
  command: async () => ({ delegated: true }),
};
const signal = new AbortController().signal;
test('disabled recovery preserves the existing application and rejects the browser route', () => {
  assert.equal(
    withEmployeeRecovery(application, async () => assert.fail('SQL'), {
      ...config,
      moderationRecoveryEnabled: false,
    }),
    application,
  );
  assert.throws(() => employeeDirectRoute('/moderation/recovery', 'POST', {}), { status: 403 });
  assert.throws(() => employeeDirectRoute('/moderation/recovery', 'GET', config), { status: 400 });
  assert.equal(employeeDirectRoute('/moderation/recovery', 'POST', config), recoveryOperation);
});
test('recovery rejects every mixed environment before I/O', () => {
  for (const patch of [
    { origin: 'https://admin.dojipro.com' },
    { clientId: 'wrong' },
    { issuerClientId: 'wrong' },
    { database: { projectRef: 'wrong' } },
  ])
    assert.throws(() =>
      withEmployeeRecovery(application, async () => assert.fail('SQL'), { ...config, ...patch }),
    );
});
test('the enabled journal blocks all direct decision routes but preserves unrelated commands', async () => {
  const wrapped = withEmployeeRecovery(
    application,
    async () => assert.fail('Unexpected SQL'),
    config,
  );
  assert.deepEqual(await wrapped.authorize(testEmployee, signal), { allowed: true });
  for (const name of [
    'admin_decide_report_v3',
    'admin_review_moderation_appeal',
    'admin_safety_removal_command_v1',
    'admin_editorial_command_v1',
  ])
    await assert.rejects(
      wrapped.command(testEmployee, { name, args: { p_kind: 'suggestions' } }, signal),
      { status: 409 },
    );
  assert.deepEqual(
    await wrapped.command(
      testEmployee,
      { name: 'admin_editorial_command_v1', args: { p_kind: 'challenges' } },
      signal,
    ),
    { delegated: true },
  );
});
