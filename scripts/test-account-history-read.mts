import assert from 'node:assert/strict';
import { test } from 'node:test';
import { accountHistoryRead } from '../infra/portal-identity/account-history-read.mts';
import { projectMobileWorkflowHours } from '../infra/portal-identity/employee-mobile-workflows.mts';
const now = Date.now(), journey = 'diag:account-fixture-123';
const event = { journey, phase: 'profile_save', outcome: 'unconfirmed', sequence: 1, observedAt: now - 100, elapsedMs: 10, offline: true };
const row = { journey, platform: 'ios', received_at: new Date(now).toISOString(), limited: false, events: [event, { ...event, sequence: 2, observedAt: now, outcome: 'confirmed' }] };
const source = { enabled: true, limited: false, rows: [row] };
test('safe history reaches the existing authorized health projection', () => {
  const read = accountHistoryRead(source, now);
  assert.equal(read.status, 'ready'); assert.equal(read.rows[0]!.events.length, 2);
  const projected = projectMobileWorkflowHours({ source: 'device_reported', enabled: true, checked_at: new Date(now).toISOString(), rows: [], account_history: source });
  assert.deepEqual(projected.account_history, read);
  assert.equal(accountHistoryRead({ enabled: false }, now).status, 'disabled');
  assert.equal(accountHistoryRead(null, now).status, 'unavailable');
});
test('history rejects privacy leaks, mixed operations, duplicate ordering, oversized and future data', () => {
  for (const invalid of [
    { ...source, rows: [...source.rows, ...source.rows] },
    { ...source, rows: Array(26).fill(row) },
    { ...source, rows: [{ ...row, received_at: new Date(now + 1).toISOString() }] },
    ...[{ ...event, token: 'private' }, { ...event, sequence: 0 }, { ...event, phase: 'upload' },
      { ...event, observedAt: now + 31000 }].map(bad => ({ ...source, rows: [{ ...row, events: [bad] }] })),
    { ...source, rows: [{ ...row, events: [event, { ...event, phase: 'sign_in', sequence: 2 }] }] },
  ]) assert.equal(accountHistoryRead(invalid, now).status, 'unavailable');
});
