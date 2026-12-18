import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { releaseAsset } from './release-asset';
import { healthFixture } from '../health-fixture';
import { completionFixture } from '../completion-health-fixture';

test('compiled completion health reconciles failure, stale data and recovery without reload', async ({
  page,
}) => {
  const origin = 'https://admin-staging.dojipro.com';
  let mode: 'ready' | 'missing' | 'failed' | 'stale' | 'recovered' = 'ready';
  let offset = 0;
  const unexpected: string[] = [],
    errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.clock.install();
  await page.routeWebSocket('**/*', (socket) => socket.close());
  await page.route('**/*', async (route) => {
    const request = route.request(),
      url = new URL(request.url());
    const json = (value: unknown, status = 200) => route.fulfill({ status, json: value });
    if (url.origin === 'https://cdn.ably.com')
      return route.fulfill({ contentType: 'application/javascript', body: '' });
    if (url.origin !== origin) {
      unexpected.push(url.origin);
      return route.abort();
    }
    if (url.pathname === '/api/session')
      return json({
        signedIn: true,
        assurance: 'aal2',
        csrf: 'c'.repeat(43),
        operator: {
          user_id: '10000000-0000-4000-8000-000000000001',
          display_name: 'Synthetic reviewer',
          capabilities: { operations_read: true },
        },
      });
    if (url.pathname === '/api/rpc') {
      const { name } = request.postDataJSON() as { name: string };
      if (
        name === 'get_admin_staff_event_channels_v1' ||
        name === 'get_admin_event_health_history_v1'
      )
        return json([]);
      const at = Date.now() + offset;
      if (name === 'portal_platform_health_summary_v1')
        return json({
          enabled: true,
          available: true,
          observed_at: new Date(at).toISOString(),
          stale: false,
          operational: { available: true, healthy: true },
          workflows: { available: true, enabled: true },
        });
      if (name === 'portal_platform_health_v1') {
        if (mode === 'failed') return json({}, 503);
        const completion = completionFixture(
          new Date(at - (mode === 'stale' ? 181000 : 0)).toISOString(),
        );
        return json({
          ...healthFixture(at),
          workflows: {
            completion: {
              ...completion,
              ...(mode === 'missing' ? { matched: 1, missing: 1, sparks: 20 } : {}),
              ...(mode === 'recovered'
                ? { failed_at: completion.observed_at, recovered_at: completion.observed_at }
                : {}),
            },
          },
        });
      }
      unexpected.push(name);
      return route.abort();
    }
    if (request.method() !== 'GET') {
      unexpected.push(url.pathname);
      return route.abort();
    }
    const asset = await releaseAsset(url.pathname);
    if (!asset) throw Error('Exact Staging package required');
    return route.fulfill(asset);
  });
  await page.goto(origin + '/#/administration/health');
  await page.getByRole('button', { name: 'Details for Completion rewards' }).click();
  const region = page.getByRole('region', { name: 'Completion and reward health' });
  await expect(region.getByText('Reward entries match', { exact: true })).toBeVisible();
  expect(
    (
      await new AxeBuilder({ page })
        .include('[aria-label="Completion and reward health"]')
        .analyze()
    ).violations,
  ).toEqual([]);
  for (const next of ['missing', 'failed', 'stale', 'recovered'] as const) {
    mode = next;
    offset += 61000;
    await page.clock.fastForward(61000);
    if (next === 'missing')
      await expect(region.getByText(/1 completions have a missing reward/)).toBeVisible();
    if (next === 'failed')
      await expect(
        region.getByText('Current completion and reward health is not verified.'),
      ).toBeVisible();
    if (next === 'stale')
      await expect(region.getByText('Outdated', { exact: true })).toHaveCount(2);
    if (next === 'recovered') {
      await expect(region.getByText(/^Recovered /)).toBeVisible();
      await expect(region.getByText('Reward entries match', { exact: true })).toBeVisible();
    }
    await expect(page.getByRole('tab', { name: 'Backend & cleanup', exact: true })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  }
  expect(unexpected).toEqual([]);
  expect(errors).toEqual([]);
});
