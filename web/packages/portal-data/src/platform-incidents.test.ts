import { expect, it } from 'vitest';
import { platformIncidents } from './platform-incidents';
import { incidentsFixture } from '../../../tests/platform-incidents-fixture';
it('projects fixed incident fields and preserves independent unresolved signals', () => {
  const value = incidentsFixture();
  const parsed = platformIncidents({ ...value, private: 'secret' });
  expect(parsed.status).toBe('ready');
  expect(parsed).toEqual(platformIncidents(value));
  expect(JSON.stringify(parsed)).not.toContain('secret');
  expect(platformIncidents({ status: 'disabled' })).toEqual({ status: 'disabled' });
});
it('rejects malformed, unbounded, duplicate and conflicting history', () => {
  const value = incidentsFixture();
  for (const bad of [
    null,
    {},
    { ...value, latest: [] },
    { ...value, latest: Array(5).fill(value.latest[0]) },
    { ...value, open_signals: ['cleanup_run', 'cleanup_run'] },
    { ...value, incidents: Array(26).fill(value.incidents[0]) },
    { ...value, observed_at: 'bad' },
    { ...value, last_attempt: false },
    ...[
      { id: -1 },
      { signal: 'secret' },
      { phase: 'raw error' },
      { ended_at: value.observed_at },
      { opened_at: '2099-01-01' },
    ].map((patch) => ({
      ...value,
      incidents: [{ ...value.incidents[0], ...patch }],
    })),
  ])
    expect(platformIncidents(bad).status).toBe('unavailable');
});
