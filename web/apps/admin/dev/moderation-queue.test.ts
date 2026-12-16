import { expect, it } from 'vitest';
import { moderationQueue, type QueueQuery } from '../src/review/moderation-queue';
const id = '10000000-0000-4000-8000-000000000001';
const query: QueueQuery = {
  kind: 'report',
  queue: 'moderation',
  state: 'open',
  owner: 'all',
  size: 5,
  sort: 'at',
  direction: 'asc',
  filter: null,
  cursor: null,
};
const row = {
  kind: 'report',
  id,
  reference: 'RPT-0001',
  subject: 'Synthetic report',
  status: 'pending',
  assigned_to: null,
  owner_name: 'Unassigned',
  priority: 'normal',
  at: '2026-12-14T10:00:00Z',
  due_at: null,
  closed: false,
};
const page = () => ({
  scope: 'moderation_queue_v2',
  queue: 'moderation',
  kind: 'report',
  items: [row],
  next_cursor: null,
});
it('projects only queue fields and enforces scope before displaying rows', () => {
  expect(
    moderationQueue(
      { ...page(), items: [{ ...row, private_statement: 'not a queue field' }] },
      query,
      id,
    ).items[0],
  ).toEqual(row);
  for (const override of [
    { scope: 'other' },
    { queue: 'restricted_safety' },
    { kind: 'appeal' },
    { items: Array(6).fill(row) },
    { items: [row, row] },
  ])
    expect(() => moderationQueue({ ...page(), ...override }, query, id)).toThrow();
});
it('rejects state, ownership and record-type mismatches rather than hiding returned rows', () => {
  expect(() => moderationQueue(page(), { ...query, owner: 'mine' }, id)).toThrow();
  expect(() => moderationQueue(page(), { ...query, state: 'completed' }, id)).toThrow();
  expect(() => moderationQueue(page(), { ...query, state: 'information_needed' }, id)).toThrow();
  for (const override of [
    { kind: 'appeal' },
    { reference: 'APL-0001' },
    { priority: 'invented' },
    { at: 'invalid' },
    { assigned_to: 'invalid' },
    { closed: true },
    { status: 'completed' },
  ])
    expect(() =>
      moderationQueue({ ...page(), items: [{ ...row, ...override }] }, query, id),
    ).toThrow();
});
it('requires a full bounded page and an exact last-row cursor', () => {
  const items = Array.from({ length: 5 }, (_, n) => ({
    ...row,
    id: `10000000-0000-4000-8000-${String(n + 1).padStart(12, '0')}`,
  }));
  const next_cursor = { value: row.at, id: items[4]!.id };
  expect(moderationQueue({ ...page(), items, next_cursor }, query, id).next_cursor).toEqual(
    next_cursor,
  );
  expect(() =>
    moderationQueue({ ...page(), items, next_cursor: { ...next_cursor, id } }, query, id),
  ).toThrow();
  expect(() => moderationQueue({ ...page(), next_cursor }, query, id)).toThrow();
});
