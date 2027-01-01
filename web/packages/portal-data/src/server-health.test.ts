import { expect, it } from 'vitest';
import { serverHealth, serverHealthCurrent } from './server-health';
import { serverHealthFixture } from '../../../tests/server-health-fixture';
it('projects bounded evidence, strips private fields and expires source time', () => {
  const now = Date.now(), fixture = serverHealthFixture(now);
  const parsed = serverHealth({ ...fixture, private: 'discard' });
  expect(parsed).toEqual(fixture);
  expect(serverHealthCurrent(parsed, now + 180001)).toBe(false);
  expect(serverHealthCurrent(parsed, now)).toBe(true);
  expect(serverHealthCurrent(parsed, now - 31000)).toBe(false);
  expect(serverHealth({ status: 'disabled' })).toEqual({ status: 'disabled' });
  expect(serverHealth({ status: 'unavailable', attempted_at: fixture.attempted_at, failure: 'access_denied', history: [] }).failure).toBe('access_denied');
});
it('never treats malformed or missing aggregates as measured zero', () => {
  const fixture = serverHealthFixture();
  for (const patch of [{ rows: Array(26).fill(fixture.rows[0]) }, { history: Array(6).fill(fixture.history[0]) }, { rows: [...fixture.rows, ...fixture.rows] }, { window_start: fixture.window_end }, { attempted_at: 'invalid' }, { history: [{ ...fixture.history[0], recovered_at: fixture.history[0]?.failed_at }] }, { rows: [{ ...fixture.rows[0], count: -1 }] }, { rows: [{ ...fixture.rows[0], lane: 'private' }] }])
    expect(serverHealth({ ...fixture, ...patch }).status).toBe('unavailable');
  expect(serverHealth(null).status).toBe('unavailable');
  expect(serverHealth({ ...fixture, rows: [], history: [] }).status).toBe('ready');
});
