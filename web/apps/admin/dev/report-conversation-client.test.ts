import { beforeEach, expect, it, vi } from 'vitest';
import type { EmployeeSessionController, EmployeeSessionState } from '@doji/portal-data/employee';
import { employeeWorkflowRequest } from '../src/review/employee-workflow';
import { pendingReportRequest, reportConversationClient } from '../src/review/report-conversation-client';
import { assignmentPage } from '../src/review/report-assignment-contract';
vi.mock('../src/review/employee-workflow', () => ({ employeeWorkflowRequest: vi.fn() }));
const id = '99010000-0000-4000-8000-000000000010';
function fixture() {
  let state: EmployeeSessionState = {
    phase: 'ready',
    busy: false,
    message: '',
    cache: null,
    operator: {
      user_id: id,
      display_name: 'Synthetic reviewer',
      capabilities: { moderation_read: true, moderation_write: true },
    },
    session: { realm: 'employee', subject: id, epoch: '1' },
  };
  const controller = {
    getSnapshot: () => state,
    isFresh: () => state.phase === 'ready',
    moderate: vi.fn(),
  } as unknown as EmployeeSessionController;
  return {
    controller,
    client: reportConversationClient(controller),
    revoke: () => {
      state = { ...state, phase: 'signed-out', session: null, operator: null };
    },
  };
}
beforeEach(() => {
  vi.mocked(employeeWorkflowRequest).mockReset();
  vi.stubGlobal(
    'fetch',
    vi.fn(() => {
      throw Error('Unmocked request');
    }),
  );
});
it('preserves a decision across remounts and rejects other commands until the exact retry settles', async () => {
  const f = fixture();
  const command = {
    id,
    kind: 'decision' as const,
    action: 'no_violation',
    restricted: false,
    reason: 'Synthetic internal explanation.',
    notice: 'Synthetic member notice.',
    policy: 'no_violation',
    severity: 'none',
    account: null,
    days: null,
  };
  vi.mocked(f.controller.moderate).mockRejectedValueOnce(Error('Lost response'));
  await expect(f.client.decide(command)).rejects.toThrow('Lost response');
  const original = vi.mocked(f.controller.moderate).mock.calls[0]![0];
  const remounted = reportConversationClient(f.controller);
  await expect(remounted.request(id, 'A different information request.', null)).rejects.toThrow(
    'unconfirmed',
  );
  await expect(
    remounted.decide({ ...command, reason: 'Changed reason is not a retry.' }),
  ).rejects.toThrow('unconfirmed');
  expect(f.controller.moderate).toHaveBeenCalledTimes(1);
  vi.mocked(f.controller.moderate).mockResolvedValueOnce({ id, action: 'no_violation' });
  await remounted.decide(command);
  expect(vi.mocked(f.controller.moderate).mock.calls[1]![0]).toEqual(original);
  expect(pendingReportRequest(f.controller)).toBeUndefined();
});
it('does not retain a rejected decision or allow an ownership release through decisions', async () => {
  const f = fixture();
  vi.mocked(f.controller.moderate).mockRejectedValueOnce(
    Object.assign(Error('Conflict'), { status: 409 }),
  );
  await expect(
    f.client.decide({
      id,
      kind: 'triage',
      action: 'set_priority',
      priority: 'high',
      restricted: false,
    }),
  ).rejects.toThrow('Conflict');
  expect(pendingReportRequest(f.controller)).toBeUndefined();
  await expect(
    f.client.decide({ id, kind: 'triage', action: 'release', restricted: false }),
  ).rejects.toThrow('Invalid report action');
  expect(f.controller.moderate).toHaveBeenCalledTimes(1);
});
it('retains immutable information intent and rejects a different action while uncertain', async () => {
  const f = fixture();
  vi.mocked(employeeWorkflowRequest).mockRejectedValueOnce(Error('Lost response'));
  await expect(f.client.request(id, 'Please provide synthetic context.', null)).rejects.toThrow();
  const first = vi.mocked(employeeWorkflowRequest).mock.calls[0]!;
  expect(pendingReportRequest(f.controller)?.kind).toBe('information');
  await expect(
    f.client.request(id, 'Please provide synthetic context.', null, 'escalation'),
  ).rejects.toThrow('unconfirmed');
  expect(employeeWorkflowRequest).toHaveBeenCalledTimes(1);
  vi.mocked(employeeWorkflowRequest).mockResolvedValueOnce({
    request_id: pendingReportRequest(f.controller)!.key,
    report_id: id,
    replayed: true,
  });
  await f.client.request(id, 'Please provide synthetic context.', null);
  expect(vi.mocked(employeeWorkflowRequest).mock.calls[1]?.slice(0, 2)).toEqual(first.slice(0, 2));
  expect(pendingReportRequest(f.controller)).toBeUndefined();
});
it('escalation dispatches only the workflow command and repeats its exact key', async () => {
  const f = fixture();
  vi.mocked(employeeWorkflowRequest).mockRejectedValueOnce(Error('Lost response'));
  await expect(f.client.request(id, 'Needs urgent review.', null, 'escalation')).rejects.toThrow();
  const pending = pendingReportRequest(f.controller)!;
  expect(employeeWorkflowRequest).toHaveBeenCalledWith(
    f.controller,
    {
      name: 'admin_escalate_report_workflow_v1',
      args: { p_report_id: id, p_command_id: pending.key, p_reason: 'Needs urgent review.' },
    },
    expect.any(Function),
  );
  vi.mocked(employeeWorkflowRequest).mockResolvedValueOnce({
    request_id: pending.key,
    report_id: id,
    replayed: true,
  });
  await f.client.request(id, 'Needs urgent review.', null, 'escalation');
  expect(vi.mocked(employeeWorkflowRequest).mock.calls[1]?.slice(0, 2)).toEqual(
    vi.mocked(employeeWorkflowRequest).mock.calls[0]?.slice(0, 2),
  );
});
it('fences late results and clears prior-session intent after revocation', async () => {
  const f = fixture();
  let finish!: (value: unknown) => void;
  vi.mocked(employeeWorkflowRequest).mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const request = f.client.request(id, 'Please provide synthetic context.', null);
  const pending = pendingReportRequest(f.controller)!;
  f.revoke();
  finish({ request_id: pending.key, report_id: id, replayed: false });
  await expect(request).rejects.toThrow('session changed');
  expect(pendingReportRequest(f.controller)).toBeUndefined();
});
it('does not treat malformed or cross-report reads as an empty conversation', async () => {
  const f = fixture(),
    signal = new AbortController().signal;
  vi.mocked(employeeWorkflowRequest).mockResolvedValueOnce({
    contract_version: 1,
    items: [],
    report_id: 'other',
    waiting_request_id: null,
    escalation: null,
  });
  await expect(f.client.read(id, signal)).rejects.toThrow('verified');
  vi.mocked(employeeWorkflowRequest).mockResolvedValueOnce({
    contract_version: 1,
    items: [],
    report_id: id,
    waiting_request_id: null,
    escalation: { reason: 'unverified' },
  });
  await expect(f.client.read(id, signal)).rejects.toThrow('verified');
  vi.mocked(employeeWorkflowRequest).mockResolvedValueOnce({
    contract_version: 1,
    items: [],
    report_id: id,
    waiting_request_id: null,
    escalation: null,
  });
  await expect(f.client.read(id, signal)).resolves.toMatchObject({
    items: [],
    waiting: false,
    escalation: null,
  });
});
it('fences a queued command before dispatch when the employee session changes', async () => {
  const f = fixture();
  vi.mocked(employeeWorkflowRequest).mockImplementationOnce(async (_path, _body, beforeSend) => {
    f.revoke();
    beforeSend?.();
    throw Error('Must not reach dispatch');
  });
  await expect(f.client.request(id, 'Please provide synthetic context.', null)).rejects.toThrow(
    'session changed',
  );
  expect(pendingReportRequest(f.controller)).toBeUndefined();
});

it('retains the exact assignment and version on uncertain retry, including across client recreation', async () => {
  const f = fixture();
  const assignment = { target: id, expectedOwner: null, expectedUpdatedAt: null };
  vi.mocked(employeeWorkflowRequest).mockRejectedValueOnce(Error('Lost response'));
  await expect(
    f.client.request(id, 'Synthetic assignment reason.', null, 'assignment', assignment),
  ).rejects.toThrow();
  const first = vi.mocked(employeeWorkflowRequest).mock.calls[0]!;
  assignment.expectedOwner = id as never;
  expect(pendingReportRequest(f.controller)?.assignment?.expectedOwner).toBeNull();
  await expect(
    f.client.request(id, 'Synthetic assignment reason.', null, 'assignment', assignment),
  ).rejects.toThrow('unconfirmed');
  expect(employeeWorkflowRequest).toHaveBeenCalledTimes(1);
  const pending = pendingReportRequest(f.controller)!;
  vi.mocked(employeeWorkflowRequest).mockResolvedValueOnce({
    request_id: pending.key,
    report_id: id,
    assigned_to: id,
    replayed: true,
  });
  await reportConversationClient(f.controller).request(
    id,
    pending.question,
    null,
    'assignment',
    pending.assignment,
  );
  expect(vi.mocked(employeeWorkflowRequest).mock.calls[1]?.slice(0, 2)).toEqual(first.slice(0, 2));
  expect(pendingReportRequest(f.controller)).toBeUndefined();
});

it('keeps an assignment uncertain when its receipt names a different owner', async () => {
  const f = fixture();
  vi.mocked(employeeWorkflowRequest).mockImplementationOnce(async () => ({
    request_id: pendingReportRequest(f.controller)!.key,
    report_id: id,
    assigned_to: '99010000-0000-4000-8000-000000000099',
    replayed: false,
  }));
  await expect(
    f.client.request(id, 'Synthetic assignment reason.', null, 'assignment', {
      target: id,
      expectedOwner: null,
      expectedUpdatedAt: null,
    }),
  ).rejects.toThrow('receipt');
  expect(pendingReportRequest(f.controller)?.kind).toBe('assignment');
});

it('validates bounded assignment reads and never treats invalid responses as empty', async () => {
  const valid = {
    report_id: id,
    assigned_to: null,
    updated_at: null,
    can_assign: true,
    items: [{ id, label: 'Synthetic reviewer' }],
  };
  expect(assignmentPage(valid, id)).toMatchObject({ owner: null, canAssign: true, hasMore: false });
  for (const invalid of [
    null,
    { ...valid, report_id: 'wrong' },
    { ...valid, can_assign: null },
    { ...valid, items: [...valid.items, ...valid.items] },
    { ...valid, updated_at: 'invalid' },
  ])
    expect(() => assignmentPage(invalid, id)).toThrow('verified');
  const f = fixture();
  vi.mocked(employeeWorkflowRequest).mockResolvedValueOnce(valid);
  await expect(f.client.assignment(id, new AbortController().signal)).resolves.toMatchObject({
    canAssign: true,
  });
  const abort = new AbortController();
  abort.abort();
  await expect(f.client.assignment(id, abort.signal)).rejects.toThrow();
  expect(employeeWorkflowRequest).toHaveBeenCalledTimes(1);
});

it('fences history reads when the session changes or the caller cancels', async () => {
  const f = fixture();
  const value = { contract_version: 2, report_id: id, subject_id: id, kind: 'report', items: [] };
  vi.mocked(employeeWorkflowRequest).mockImplementationOnce(async () => {
    f.revoke();
    return value;
  });
  await expect(
    f.client.history(id, id, 'report', 20, null, new AbortController().signal),
  ).rejects.toThrow('session');
  const other = fixture(),
    abort = new AbortController();
  abort.abort();
  await expect(other.client.history(id, id, 'report', 20, null, abort.signal)).rejects.toThrow();
  expect(employeeWorkflowRequest).toHaveBeenCalledTimes(1);
});
