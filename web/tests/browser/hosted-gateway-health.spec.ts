import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { releaseAsset } from './release-asset';
import { healthFixture } from '../health-fixture';
import { gatewayHealthFixture } from '../gateway-health-fixture';
import { requestInvestigationFixture } from '../request-investigation-fixture';

test('packaged gateway health keeps failure, unavailable, stale and recovery states distinct without refreshing', async ({ page }) => {
  const origin = 'https://admin-staging.dojipro.com';
  let mode: 'failed' | 'unavailable' | 'stale' | 'recovered' = 'failed';
  let offset = 0, navigations = 0;
  const unexpected: string[] = [], errors: string[] = [];
  await page.clock.install();
  page.on('pageerror', error => errors.push(error.message));
  await page.routeWebSocket('**/*', socket => socket.close());
  await page.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url());
    const json = (value: unknown) => route.fulfill({ json: value });
    if (url.origin === 'https://cdn.ably.com') return route.fulfill({ contentType: 'application/javascript', body: '' });
    if (url.origin !== origin) { unexpected.push(url.origin); return route.abort(); }
    if (request.isNavigationRequest()) navigations++;
    if (url.pathname === '/api/session') return json({ signedIn: true, assurance: 'aal2', csrf: 'c'.repeat(43),
      operator: { user_id: '10000000-0000-4000-8000-000000000001', display_name: 'Synthetic operator', capabilities: { operations_read: true } } });
    if (url.pathname === '/api/rpc') {
      const { name } = request.postDataJSON() as { name: string };
      const at = Date.now() + offset;
      if (name === 'get_admin_staff_event_channels_v1' || name === 'get_admin_event_health_history_v1') return json([]);
      if (name === 'portal_platform_health_summary_v1') return json({ enabled: true, available: true,
        observed_at: new Date(at).toISOString(), stale: false, operational: { available: true, healthy: true }, workflows: { available: true, enabled: true } });
      if (name === 'portal_platform_health_v1') {
        const source = gatewayHealthFixture(at - (mode === 'stale' ? 181000 : 0));
        const gateway = mode === 'unavailable' ? { ...source, status: 'unavailable', failure: 'access_denied' }
          : mode === 'recovered' ? { ...source, rows: source.rows.map(row => ({ ...row, errors: 0 })),
            history: source.history.map(row => ({ ...row, recovered_at: new Date(at - 60000).toISOString() })) } : source;
        const investigation = requestInvestigationFixture(at - (mode === 'stale' ? 181000 : 0), mode !== 'recovered');
        return json({ ...healthFixture(at), workflows: { gateway_health: gateway, request_investigation:
          mode === 'unavailable' ? { ...investigation, status: 'unavailable', failure: 'access_denied' } : investigation } });
      }
      unexpected.push(name); return route.abort();
    }
    if (request.method() !== 'GET') { unexpected.push(url.pathname); return route.abort(); }
    const asset = await releaseAsset(url.pathname);
    if (!asset) throw Error('Exact package required');
    return route.fulfill(asset);
  });
  await page.goto(origin + '/#/administration/health');
  await page.getByRole('region', { name: 'Needs attention' }).getByRole('button', { name: 'Investigate requests', exact: true }).click();
  const region = page.getByRole('region', { name: 'Request speed and gateway health' });
  const investigation = page.getByRole('region', { name: 'Slow and failed request investigation' });
  await investigation.getByRole('button', { name: 'Inspect Feed', exact: true }).click();
  await investigation.getByRole('button', { name: /Failure & recovery history/ }).click();
  await expect(investigation.getByRole('button', { name: 'Hide Feed', exact: true })).toHaveAttribute('aria-expanded', 'true');
  expect((await new AxeBuilder({ page }).include('[aria-label="Slow and failed request investigation"]').analyze()).violations).toEqual([]);
  await expect(region.getByText('Needs review', { exact: true })).toHaveCount(2);
  await expect(region.getByText(/Worker requests · No recovery observed/)).toBeVisible();
  expect((await new AxeBuilder({ page }).include('[aria-label="Request speed and gateway health"]').analyze()).violations).toEqual([]);
  for (const next of ['unavailable', 'stale', 'recovered'] as const) {
    mode = next; offset += 61000;
    await page.clock.fastForward(61000);
    await expect(region.getByText(next === 'unavailable' ? /Log access was denied/ : next === 'stale'
      ? /Gateway readings are outdated/ : /Worker requests · Recovery observed/)).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Backend & cleanup' })).toHaveAttribute('aria-selected', 'true');
    await expect(investigation.getByText(next === 'unavailable' ? /Log access was denied/ : next === 'stale'
      ? /These readings are outdated/ : /Recovery observed/)).toBeVisible();
  }
  await expect(investigation.getByRole('button', { name: 'Hide Feed', exact: true })).toHaveAttribute('aria-expanded', 'true');
  await expect(region.getByText('No errors observed', { exact: true })).toHaveCount(2);
  for (const width of [1920, 1366, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 1000 });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), { message: `Page fits ${width}px` }).toBe(true);
  }
  await expect(region.getByRole('heading', { name: 'Request speed & gateway health' })).toBeVisible();
  const layout = await region.evaluate(element => ({ width: element.clientWidth, scroll: element.scrollWidth,
    overflow: [...element.querySelectorAll('*')].filter(child => child.scrollWidth > child.clientWidth)
      .map(child => ({ tag: child.tagName, class: child.className, width: child.clientWidth, scroll: child.scrollWidth })) }));
  expect(layout.scroll, JSON.stringify(layout)).toBeLessThanOrEqual(layout.width);
  expect(await investigation.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
  expect(navigations).toBe(1); expect(unexpected).toEqual([]); expect(errors).toEqual([]);
});
