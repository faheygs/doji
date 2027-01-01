import { expect, it } from 'vitest';
import { gatewayHealth, gatewayCurrent } from './gateway-health';
import { gatewayHealthFixture } from '../../../tests/gateway-health-fixture';
it('projects bounded measurements and rejects malformed, stale or future evidence', () => {
  const now = Date.now(), fixture = gatewayHealthFixture(now), parsed = gatewayHealth(fixture);
  expect(parsed.status).toBe('ready'); expect(gatewayCurrent(parsed, now)).toBe(true);
  expect(gatewayCurrent(parsed, now + 180001)).toBe(false); expect(gatewayCurrent(parsed, now - 30001)).toBe(false);
  expect(gatewayHealth({ status: 'disabled' }).status).toBe('disabled');
  for (const value of [null, {}, { ...fixture, rows: [] }, { ...fixture, rows: [fixture.rows[0], fixture.rows[0]] },
    { ...fixture, history: Array(4).fill(fixture.history[0]) }, { ...fixture, window_end: fixture.window_start },
    { ...fixture, rows: fixture.rows.map(row => ({ ...row, errors: 20 })) },
    { ...fixture, rows: fixture.rows.map(row => ({ ...row, count: 0, errors: 0 })) }]) expect(gatewayHealth(value).status).toBe('unavailable');
  expect(gatewayHealth({ status: 'unavailable', attempted_at: fixture.attempted_at, history: [], failure: 'access_denied' }).failure).toBe('access_denied');
});
