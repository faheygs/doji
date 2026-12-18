import test from 'node:test';
import assert from 'node:assert/strict';
import { submissionHistoryRead } from '../infra/portal-identity/submission-history-read.mts';
import { createEmployeeMobileWorkflows } from '../infra/portal-identity/employee-mobile-workflows.mts';
import { mobileWorkflowRead, mobileWorkflowCountsRead } from '../infra/portal-identity/mobile-workflow-read.mts';
const checked = Date.parse('2026-12-18T20:00:00Z');
const failed = new Date(checked - 60000).toISOString();
const event = {
  journey: 'diag:synthetic-journey-0001',
  sequence: 1,
  phase: 'upload',
  outcome: 'failed',
  observedAt: checked - 60000,
  elapsedMs: 10,
  offline: true,
};
const row = {
  journey: event.journey,
  platform: 'ios',
  phase: 'upload',
  first_failed_at: failed,
  last_failed_at: failed,
  recovered_at: null,
  received_at: new Date(checked).toISOString(),
  events: [event],
  limited: false,
};
const history = { enabled: true, limited: false, rows: [row] };
test('safe bounded history preserves unknown recovery and drops private database metadata', () => {
  const result = submissionHistoryRead(
    { ...history, actor: 'private', rows: [{ ...row, actor_hash: 'private' }] },
    checked,
  );
  assert.equal(result.status, 'ready');
  assert.equal(result.rows[0]?.recovered_at, null);
  assert.ok(!JSON.stringify(result).includes('private'));
  for (const value of [
    null,
    {},
    { ...history, rows: Array(26).fill(row) },
    { ...history, rows: [row, row] },
    { ...history, rows: [{ ...row, recovered_at: new Date(checked - 120000).toISOString() }] },
    { ...history, rows: [{ ...row, events: [{ ...event, message: 'private' }] }] },
    {
      ...history,
      rows: [{ ...row, received_at: new Date(checked - 31 * 86400000).toISOString() }],
    },
  ])
    assert.equal(submissionHistoryRead(value, checked).status, 'unavailable');
  assert.equal(submissionHistoryRead({ enabled: false }, checked).status, 'disabled');
  assert.equal(submissionHistoryRead({ ...history, rows: [] }, checked).status, 'ready');
});
test('authorized employee projection survives both server and browser validation; permission loss denies it', async () => {
  let allowed = true;
  const read = createEmployeeMobileWorkflows<string>(
    {
      authorize: async () => ({ capabilities: { operations_read: allowed } }),
      command: async () => ({
        source: 'device_reported',
        enabled: true,
        checked_at: new Date(checked).toISOString(),
        rows: [],
        submission_history: history,
      }),
    },
    true,
  );
  const value = await read('synthetic', new AbortController().signal);
  assert.deepEqual(mobileWorkflowRead(value).submission_history?.rows, [row]);
  assert.equal(mobileWorkflowCountsRead(value).submission_history, undefined);
  allowed = false;
  await assert.rejects(() => read('synthetic', new AbortController().signal), { status: 403 });
});
