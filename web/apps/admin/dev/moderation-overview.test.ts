import { expect, it, vi } from 'vitest';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { moderationOverview, readModerationOverview } from '../src/review/moderation-overview';

const fixture = () => ({
  scope: 'moderation_overview_v2',
  queue: 'moderation',
  as_of: '2026-12-14T12:00:00Z',
  counts: { report: { total: 104, mine: 30, unassigned: 70 } },
  ideas: { total: 9, mine: 2 },
  urgent_count: 70,
  urgent: [
    {
      kind: 'external_intake',
      id: '10000000-0000-4000-8000-000000000001',
      reference: 'SAFE-0001',
      due_at: '2026-12-14T10:00:00Z',
      assigned_to: null,
      closed: false,
    },
  ],
});
it('projects full counts separately from bounded urgent rows, without leaking extra fields', () => {
  const result = moderationOverview(fixture());
  expect(result.counts.report.total).toBe(104);
  expect(result.counts.appeal).toEqual({ total: 0, mine: 0, unassigned: 0 });
  expect(result.urgent_count).toBe(70);
  expect(result.urgent).toHaveLength(1);
  expect(result.urgent[0]).not.toHaveProperty('assigned_to');
  expect(moderationOverview({ ...fixture(), ideas: null }).ideas).toBeNull();
});
it('rejects wrong scope, invalid counts and invalid or out-of-scope urgent records', () => {
  for (const overrides of [
    { scope: 'oldest_25' },
    { queue: 'restricted_safety' },
    { as_of: 'invalid' },
    { counts: { business: {} } },
    { counts: { report: { total: 2, mine: 2, unassigned: 1 } } },
    { counts: { report: { total: -1, mine: 0, unassigned: 0 } } },
    { ideas: undefined },
    { ideas: { total: 0, mine: 1 } },
    { urgent_count: 0 },
    { urgent: Array(6).fill(fixture().urgent[0]) },
    { urgent: [fixture().urgent[0], fixture().urgent[0]] },
    { urgent: [{ ...fixture().urgent[0], kind: 'business_application' }] },
    { urgent: [{ ...fixture().urgent[0], closed: true }] },
    { urgent: [{ ...fixture().urgent[0], assigned_to: 'someone' }] },
    { urgent: [{ ...fixture().urgent[0], reference: 'RPT-0001' }] },
  ])
    expect(() => moderationOverview({ ...fixture(), ...overrides })).toThrow();
});
it('uses the existing session-fenced authorized controller read with cancellation', async () => {
  const read = vi.fn(async (_permission, _path, _args, parse) => parse(fixture()));
  const controller = { read } as unknown as EmployeeSessionController;
  const signal = new AbortController().signal;
  const result = await readModerationOverview(controller, signal);
  expect(read).toHaveBeenCalledWith(
    'moderation_read',
    '/moderation/overview-v2',
    { p_queue: 'moderation' },
    moderationOverview,
    signal,
  );
  expect(result.counts.report.total).toBe(104);
});
