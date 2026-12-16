import { beforeEach, expect, it, vi } from 'vitest';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { assignmentHistory, assignmentHistoryClient } from '../src/review/moderation-assignment-history';
import { employeeWorkflowRequest } from '../src/review/employee-workflow';
vi.mock('../src/review/employee-workflow', () => ({ employeeWorkflowRequest: vi.fn() }));
const id = '10000000-0000-4000-8000-000000000001';
const entry = (revision = 1) => ({
  revision,
  occurred_at: '2026-12-14T10:00:00Z',
  actor_id: id,
  actor_name: 'Synthetic actor',
  prior_owner: null,
  next_owner: id,
  owner_name: 'Synthetic owner',
  reason: null,
  action: 'assigned',
});
beforeEach(() => vi.resetAllMocks());
it('projects attribution, reasons and bounded descending history without leaking extra data', () => {
  const items = Array.from({ length: 20 }, (_, index) => entry(21 - index));
  expect(assignmentHistory({ items, next: 2 }, null)).toMatchObject({
    items: [
      { actor_name: 'Synthetic actor' },
      ...items.slice(1).map((item) => expect.objectContaining({ revision: item.revision })),
    ],
    next: 2,
  });
  expect(
    assignmentHistory({ items: [{ ...entry(), secret: 'not exposed' }], next: null }, null)
      .items[0],
  ).not.toHaveProperty('secret');
  expect(
    assignmentHistory(
      {
        items: [
          {
            ...entry(),
            prior_owner: id,
            action: 'reassigned',
            reason: 'Documented synthetic handoff',
          },
        ],
        next: null,
      },
      null,
    ).items[0]?.reason,
  ).toBe('Documented synthetic handoff');
});
it('rejects oversized, contradictory, malformed and repeated history pages', () => {
  for (const value of [
    { items: Array(21).fill(entry()), next: null },
    { items: [entry(2), entry(2)], next: null },
    { items: [entry(2), entry(3)], next: null },
    { items: [entry()], next: 1 },
    { items: [{ ...entry(), action: 'reassigned' }], next: null },
    { items: [{ ...entry(), occurred_at: 'invalid' }], next: null },
    { items: [{ ...entry(), actor_id: 'invalid' }], next: null },
  ])
    expect(() => assignmentHistory(value, null)).toThrow();
  expect(() => assignmentHistory({ items: [entry(2)], next: null }, 2)).toThrow();
});
it('fences history on session changes before accepting a response', async () => {
  const state = {
    session: {},
    phase: 'ready',
    operator: { capabilities: { moderation_read: true } },
  };
  const controller = {
    getSnapshot: () => state,
    isFresh: () => true,
  } as unknown as EmployeeSessionController;
  vi.mocked(employeeWorkflowRequest).mockImplementation(async (_path, _body, before) => {
    before?.();
    state.session = {};
    return { items: [], next: null };
  });
  await expect(
    assignmentHistoryClient(controller)(
      'appeal',
      id,
      null,
      new AbortController().signal,
    ),
  ).rejects.toThrow('access');
});
