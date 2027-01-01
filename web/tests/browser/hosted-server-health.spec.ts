import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { releaseAsset } from './release-asset';
import { healthFixture } from '../health-fixture';
import { serverHealthFixture } from '../server-health-fixture';

test('packaged server health preserves failure history through unavailable, stale and recovered reads', async ({ page }) => {
  const origin = 'https://admin-staging.dojipro.com';
  let mode: 'failed' | 'unavailable' | 'stale' | 'recovered' = 'failed';
  let offset = 0;
  const unexpected: string[] = [], errors: string[] = [];
  await page.clock.install();
  page.on('pageerror', error => errors.push(error.message));
  await page.routeWebSocket('**/*', socket => socket.close());
  await page.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url());
    const json = (value: unknown) => route.fulfill({ json: value });
    if (url.origin === 'https://cdn.ably.com')
      return route.fulfill({ contentType: 'application/javascript', body: '' });
    if (url.origin !== origin) { unexpected.push(url.origin); return route.abort(); }
    if (url.pathname === '/api/session') return json({ signedIn: true, assurance: 'aal2', csrf: 'c'.repeat(43),
      operator: { user_id: '10000000-0000-4000-8000-000000000001', display_name: 'Synthetic operator', capabilities: { operations_read: true } } });
    if (url.pathname === '/api/rpc') {
      const { name } = request.postDataJSON() as { name: string };
      const at = Date.now() + offset;
      if (name === 'get_admin_staff_event_channels_v1' || name === 'get_admin_event_health_history_v1') return json([]);
      if (name === 'portal_platform_health_summary_v1') return json({ enabled: true, available: true,
        observed_at: new Date(at).toISOString(), stale: false, operational: { available: true, healthy: true }, workflows: { available: true, enabled: true } });
      if (name === 'portal_platform_health_v1') {
        const source = serverHealthFixture(at - (mode === 'stale' ? 181000 : 0));
        const server = mode === 'unavailable' ? { ...source, status: 'unavailable', failure: 'access_denied' }
          : mode === 'recovered' ? { ...source, rows: [{ ...source.rows[0], outcome: 'success' }],
            history: source.history.map(row => ({ ...row, recovered_at: new Date(at - 60000).toISOString() })) } : source;
        return json({ ...healthFixture(at), workflows: { server_health: server } });
      }
      unexpected.push(name); return route.abort();
    }
    if (request.method() !== 'GET') { unexpected.push(url.pathname); return route.abort(); }
    const asset = await releaseAsset(url.pathname);
    if (!asset) throw Error('Exact package required');
    return route.fulfill(asset);
  });
  await page.goto(origin + '/#/administration/health');
  await page.getByRole('button', { name: 'Details for Requests & sign-ins' }).click();
  const region = page.getByRole('region', { name: 'Request and sign-in health' });
  await expect(region.getByText('Needs review', { exact: true })).toBeVisible();
  await expect(region.getByText('Password sign-ins · No recovery observed')).toBeVisible();
  expect((await new AxeBuilder({ page }).include('[aria-label="Request and sign-in health"]').analyze()).violations).toEqual([]);
  for (const next of ['unavailable', 'stale', 'recovered'] as const) {
    mode = next; offset += 61000;
    await page.clock.fastForward(61000);
    await expect(region.getByText(next === 'unavailable' ? /Log access was denied/ : next === 'stale'
      ? /Log readings are outdated/ : 'Password sign-ins · Recovery observed', { exact: next === 'recovered' })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Backend & cleanup' })).toHaveAttribute('aria-selected', 'true');
  }
  await expect(region.getByText('No errors observed', { exact: true })).toBeVisible();
  expect(unexpected).toEqual([]);
  expect(errors).toEqual([]);
});
