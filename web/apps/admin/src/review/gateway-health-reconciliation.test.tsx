import { act, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { QueryClientProvider } from '@tanstack/react-query';
import { Chip } from '@mui/material';
import { createPortalQueryClient } from '@doji/portal-data';
import type { EmployeeSessionController, EmployeeSessionState } from '@doji/portal-data/employee';
import HealthSummaryStatus from '../connected/HealthSummaryStatus';
import { useEmployeeHealth } from '../connected/useEmployeeHealth';
import { PlatformGatewayHealth } from './PlatformGatewayHealth';
import { healthFixture } from '../../../../tests/health-fixture';
import { gatewayHealthFixture } from '../../../../tests/gateway-health-fixture';
import { gatewayHealth } from '../../../../packages/portal-data/src/gateway-health';

afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });
it('keeps outdated evidence visible without presenting current health or zero latency', () => {
  const fixture = gatewayHealthFixture(Date.now() - 180001);
  const view = render(<PlatformGatewayHealth data={gatewayHealth(fixture)} failed={false} />);
  expect(screen.getByRole('alert')).toHaveTextContent('outdated');
  expect(screen.getAllByText('Not verified')).toHaveLength(2);
  expect(screen.getAllByText('500 ms')).toHaveLength(2);
  const empty = { ...gatewayHealthFixture(), history: [], rows: fixture.rows.map(row => ({ ...row,
    count: 0, errors: 0, average_ms: null, max_ms: null })) };
  view.rerender(<PlatformGatewayHealth data={gatewayHealth(empty)} failed={false} />);
  expect(screen.getAllByText('No recorded requests')).toHaveLength(2);
  expect(screen.queryByText('0 ms')).not.toBeInTheDocument();
  view.rerender(<PlatformGatewayHealth data={gatewayHealth(empty)} failed />);
  expect(screen.getAllByText('Not verified')).toHaveLength(2);
  view.unmount();
});
it('reconciles gateway failure, unavailable collection and recovery through the existing summary without remount or refresh', async () => {
  vi.useFakeTimers();
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
  const cache = createPortalQueryClient();
  const state: EmployeeSessionState = {
    phase: 'ready', busy: false, message: '', cache,
    operator: { user_id: 'synthetic', display_name: 'Test', capabilities: { operations_read: true } },
    session: { realm: 'employee', subject: 'synthetic', epoch: '1' },
  };
  let mode: 'failure' | 'unavailable' | 'recovered' = 'failure', detailReads = 0;
  const read = vi.fn<EmployeeSessionController['read']>(async (capability, path, body, parse, signal) => {
    expect(capability).toBe('operations_read'); expect(body).toBeUndefined(); signal.throwIfAborted();
    const now = Date.now(), at = new Date(now).toISOString();
    if (path === '/portal/admin/platform-health-summary') return parse({ enabled: true, available: true,
      observed_at: at, stale: false, operational: { available: true, healthy: true }, workflows: { available: true, enabled: true } });
    if (path === '/portal/admin/platform-health-history?limit=12') return parse({ items: [] });
    expect(path).toBe('/portal/admin/platform-health'); detailReads++;
    const fixture = gatewayHealthFixture(now);
    const health = mode === 'unavailable' ? { status: 'unavailable', attempted_at: at, failure: 'access_denied', history: fixture.history }
      : mode === 'recovered' ? { ...fixture, rows: fixture.rows.map(row => ({ ...row, errors: 0 })),
        history: [{ ...fixture.history[0], recovered_at: new Date(now - 70000).toISOString() }] } : fixture;
    return parse({ ...healthFixture(now), workflows: { gateway_health: health } });
  });
  const controller = { healthSnapshotEnabled: true, getSnapshot: () => state, subscribe: () => () => {}, read } as unknown as EmployeeSessionController;
  function Evidence() {
    const health = useEmployeeHealth(controller);
    return <><HealthSummaryStatus controller={controller} chip={Chip} open={() => {}} />
      <PlatformGatewayHealth data={health.data?.gateway_health} failed={health.snapshot.isError} /></>;
  }
  const view = render(<QueryClientProvider client={cache}><Evidence /></QueryClientProvider>);
  const flush = async (ms: number) => { await act(async () => { await vi.advanceTimersByTimeAsync(ms); }); };
  try {
    await flush(10); await flush(10);
    expect(screen.getAllByText('Needs review')[0]).toBeVisible();
    const before = detailReads;
    mode = 'unavailable'; await flush(60000); await flush(10);
    expect(detailReads).toBeGreaterThan(before);
    expect(screen.getByRole('alert')).toHaveTextContent('Log access was denied');
    expect(screen.getByText(/No recovery observed/)).toBeVisible();
    mode = 'recovered'; await flush(60000); await flush(10);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByText(/Recovery observed/)).toBeVisible();
    expect(screen.getAllByText('No errors observed')[0]).toBeVisible();
  } finally { view.unmount(); cache.clear(); }
});
