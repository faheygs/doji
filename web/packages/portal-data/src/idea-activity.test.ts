import { expect, it } from 'vitest';
import { ideaActivity, ideaActivityTitle } from './idea-activity';

const entry = {
  id: 'decision:1', action: 'editorial.pending', reason: 'Recorded reconsideration reason',
  actor_name: 'Test reviewer', owner_name: null, occurred_at: '2026-12-06T08:00:00Z',
};
it('uses human action labels without inventing activity on older servers', () => {
  expect(ideaActivityTitle('editorial.approved')).toBe('Accepted into pool');
  expect(ideaActivityTitle('editorial.rejected')).toBe('Rejected');
  expect(ideaActivityTitle('editorial.pending')).toBe('Reopened for review');
  expect(ideaActivity(undefined)).toBeUndefined();
  expect(ideaActivity([])).toEqual([]);
  expect(ideaActivity([entry])?.[0]).toMatchObject({
    reason: entry.reason, actor: entry.actor_name, at: entry.occurred_at,
  });
});
it('rejects duplicate, unbounded or malformed history rather than presenting it as complete', () => {
  expect(() => ideaActivity([entry, entry])).toThrow('Duplicate');
  expect(() => ideaActivity(Array.from({length: 31}, (_, i) => ({...entry, id: String(i)})))).toThrow();
  expect(() => ideaActivity([{...entry, occurred_at: 'unknown'}])).toThrow();
  expect(() => ideaActivity([{...entry, actor_name: null}])).toThrow();
});
