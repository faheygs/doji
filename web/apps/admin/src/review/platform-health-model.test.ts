import { describe, expect, it } from 'vitest';
import { healthHistory, healthSnapshot } from '@doji/portal-data/employee-health';
import { evaluate } from '../../../../../website/admin-portal/health-model.mts';
import { healthFixture, historyFixture } from '../../../../tests/health-fixture';
import { healthChecks, needsAttention } from './platform-health-model';
import { serverHealth } from '../../../../packages/portal-data/src/server-health';
import { serverHealthFixture } from '../../../../tests/server-health-fixture';

const now = Date.parse('2026-12-17T18:00:00Z');
function fixture() {
  const data = healthSnapshot(healthFixture(now));
  const assessment = evaluate({
    ...data,
    generatedAt: data.generated_at!,
    history: healthHistory(historyFixture(now)),
    now,
  });
  return { data, assessment };
}
describe('Platform health overview evidence', () => {
  it('does not clear an unresolved lane just because other requests succeeded', () => {
    const { data, assessment } = fixture();
    const server = serverHealthFixture(now);
    data.server_health = serverHealth({ ...server, rows: [{ ...server.rows[0], lane: 'requests', outcome: 'success' }] });
    expect(healthChecks(assessment, data, now).find(row => row.id === 'server-requests'))
      .toMatchObject({ state: 'watch', label: 'No recovery observed', section: 3 });
    data.server_health = serverHealth({ ...server, rows: [], history: [] });
    expect(healthChecks(assessment, data, now).find(row => row.id === 'server-requests'))
      .toMatchObject({ state: 'unknown', label: 'No recorded requests' });
  });
  it('routes failures to evidence without inventing a whole-app outage', () => {
    const { data, assessment } = fixture();
    const checks = healthChecks(assessment, data, now);
    expect(checks.filter(needsAttention)).toEqual([
      expect.objectContaining({ name: 'App errors', section: 1, state: 'watch' }),
    ]);
    expect(checks.find((check) => check.id === 'backend')?.state).toBe('unknown');
    expect(checks.find((check) => check.id === 'monitors')?.label).toBe('Not enabled');
  });
  it('keeps missing, stale and quiet readings separate from failed checks', () => {
    const { data } = fixture();
    data.operational.realtime_sample_count_5m = 0;
    data.sentry.issues = [];
    const assess = (time: number) => evaluate({ ...data, now: time });
    expect(
      healthChecks(assess(now), data, now).find((check) => check.name === 'Live-update speed')
        ?.label,
    ).toBe('No recent traffic');
    expect(
      healthChecks(assess(now + 181000), data, now + 181000).every(
        (check) => check.state === 'unknown',
      ),
    ).toBe(true);
    expect(
      healthChecks(evaluate({ failed: true, now }), undefined, now).every(
        (check) => check.state === 'unknown',
      ),
    ).toBe(true);
  });
  it('labels past backend failures as recorded attempts, not an active outage', () => {
    const { data, assessment } = fixture();
    data.workflows = {
      enabled: true,
      retention_enabled: false,
      observed_at: new Date(now).toISOString(),
      receipts: [],
      scheduler: null,
      hours: [
        {
          workflow: 'activate',
          outcome: 'failed',
          hour: new Date(now).toISOString(),
          attempts: 2,
          elapsed_ms: 10,
          counts: {},
        },
      ],
    };
    expect(
      healthChecks(assessment, data, now).find((check) => check.id === 'backend'),
    ).toMatchObject({ state: 'watch', label: '2 failed attempts', section: 3 });
    data.workflows.enabled = false;
    expect(
      healthChecks(assessment, data, now).find((check) => check.id === 'backend'),
    ).toMatchObject({ state: 'unknown', label: 'Not enabled' });
    data.workflows.enabled = true;
    data.workflows.hours[0]!.outcome = 'deferred';
    expect(
      healthChecks(assessment, data, now).find((check) => check.id === 'backend'),
    ).toMatchObject({
      state: 'unknown',
      label: '2 deferred attempts',
    });
  });
  it('requires current evidence from both monitors and never treats a superseded incident as recovered', () => {
    const { data, assessment } = fixture();
    data.monitor_history = {
      status: 'ready',
      latest: [
        { monitor: 'worker', state: 'healthy', observed_at: new Date(now).toISOString() },
        { monitor: 'watchdog', state: 'unavailable', observed_at: new Date(now).toISOString() },
      ],
      incidents: [],
    };
    expect(
      healthChecks(assessment, data, now).find((check) => check.id === 'monitors')?.state,
    ).toBe('watch');
    expect(
      healthChecks(assessment, data, now + 181000).find((check) => check.id === 'monitors')?.state,
    ).toBe('unknown');
  });
});
