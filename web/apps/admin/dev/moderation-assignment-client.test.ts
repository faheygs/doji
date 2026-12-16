import { beforeEach, expect, it, vi } from 'vitest';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { employeeWorkflowRequest } from '../src/review/employee-workflow';
import {
  assignmentPage,
  moderationAssignmentClient,
  pendingAssignment,
  type AssignmentIntent,
} from '../src/review/moderation-assignment-client';
vi.mock('../src/review/employee-workflow', () => ({ employeeWorkflowRequest: vi.fn() }));
const id = '10000000-0000-4000-8000-000000000001';
const target = '10000000-0000-4000-8000-000000000002';
const input: AssignmentIntent = {
  p_kind: 'appeal',
  p_id: id,
  p_target: target,
  p_revision: 1,
  p_source_version: 'version',
  p_request_id: id,
  p_reason: 'Synthetic reassignment reason',
};
const page = () => ({
  kind: 'appeal',
  id,
  revision: 1,
  source_version: 'version',
  owner_label: 'Synthetic reviewer',
  assigned_to: null,
  can_claim: true,
  can_release: false,
  can_assign: true,
  can_decide: false,
  actionable: true,
  items: [{ id: target, label: 'Synthetic target' }],
  next: null,
});
function fixture() {
  const state = {
    session: {},
    phase: 'ready',
    operator: { capabilities: { moderation_read: true, operations_read: true } },
  };
  const controller = {
    getSnapshot: () => state,
    isFresh: () => true,
  } as unknown as EmployeeSessionController;
  return { state, controller, client: moderationAssignmentClient(controller) };
}
beforeEach(() => vi.resetAllMocks());
it('validates exact record ownership, bounded choices and no release capability', () => {
  expect(assignmentPage(page(), 'appeal', id).items).toHaveLength(1);
  for (const override of [
    { id: target },
    { kind: 'suggestion' },
    { can_release: true },
    { items: Array(51).fill(page().items[0]) },
    { next: id },
  ])
    expect(() => assignmentPage({ ...page(), ...override }, 'appeal', id)).toThrow();
});
it('retains the identical uncertain command across clients and rejects another intent', async () => {
  const f = fixture();
  vi.mocked(employeeWorkflowRequest).mockImplementation(async (_path, _body, before) => {
    before?.();
    throw Error('Synthetic lost response');
  });
  await expect(f.client.submit(input)).rejects.toThrow();
  expect(pendingAssignment(f.controller)).toEqual(input);
  await expect(f.client.submit({ ...input, p_reason: 'Changed intent' })).rejects.toThrow(
    'earlier',
  );
  expect(employeeWorkflowRequest).toHaveBeenCalledTimes(1);
  vi.mocked(employeeWorkflowRequest).mockImplementation(async (_path, _body, before) => {
    before?.();
    return { kind: 'appeal', id, assigned_to: target, revision: 2 };
  });
  await moderationAssignmentClient(f.controller).submit(input);
  expect(pendingAssignment(f.controller)).toBeUndefined();
  expect(vi.mocked(employeeWorkflowRequest).mock.calls[0]?.[1]).toEqual(
    vi.mocked(employeeWorkflowRequest).mock.calls[1]?.[1],
  );
});
it('clears definitive rejection but not malformed or ambiguous success', async () => {
  const f = fixture();
  vi.mocked(employeeWorkflowRequest).mockImplementation(async (_path, _body, before) => {
    before?.();
    throw Object.assign(Error('Conflict'), { status: 409 });
  });
  await expect(f.client.submit(input)).rejects.toThrow();
  expect(pendingAssignment(f.controller)).toBeUndefined();
  vi.mocked(employeeWorkflowRequest).mockImplementation(async (_path, _body, before) => {
    before?.();
    return { kind: 'appeal', id, assigned_to: id, revision: 2 };
  });
  await expect(f.client.submit(input)).rejects.toThrow('unconfirmed');
  expect(pendingAssignment(f.controller)).toEqual(input);
});
it('fences revoked or switched sessions before dispatch and discards late reads', async () => {
  const f = fixture();
  vi.mocked(employeeWorkflowRequest).mockImplementation(async (_path, _body, before) => {
    before?.();
    f.state.session = {};
    return page();
  });
  await expect(f.client.read('appeal', id, null, new AbortController().signal)).rejects.toThrow(
    'access',
  );
  await expect(f.client.submit(input)).rejects.toThrow('access');
  expect(pendingAssignment(f.controller)).toBeUndefined();
  expect(employeeWorkflowRequest).toHaveBeenCalledTimes(1);
});
