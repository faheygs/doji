import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { releaseAsset } from './release-asset';
import { healthFixture, historyFixture } from '../health-fixture';
import { progressFixture } from '../platform-progress-fixture';
import { incidentsFixture } from '../platform-incidents-fixture';

const origin = 'https://admin-staging.dojipro.com';
async function fixture(page: Page, allowed = true) {
  const state = {
    allowed,
    fail: false,
    empty: false,
    progressMode: 'ready' as 'ready' | 'failed' | 'stale',
    incidentMode: 'failed' as 'failed' | 'stale' | 'unavailable' | 'recovered',
    clockOffset: 0,
    reads: 0,
    unexpected: [] as string[],
    errors: [] as string[],
  };
  page.on('pageerror', (error) => state.errors.push(error.message));
  await page.routeWebSocket('**/*', (socket) => socket.close());
  // Exact local package with synthetic reads only. No request can reach a live service.
  await page.route('**/*', async (route) => {
    const request = route.request(),
      url = new URL(request.url());
    const json = (value: unknown, status = 200) => route.fulfill({ status, json: value });
    if (url.origin === 'https://cdn.ably.com')
      return route.fulfill({ contentType: 'application/javascript', body: '' });
    if (url.origin !== origin) {
      state.unexpected.push(url.origin);
      return route.abort();
    }
    if (url.pathname === '/api/session')
      return json({
        signedIn: true,
        assurance: 'aal2',
        csrf: 'c'.repeat(43),
        operator: {
          user_id: '10000000-0000-4000-8000-000000000001',
          display_name: 'Synthetic operator',
          capabilities: { operations_read: state.allowed },
        },
      });
    if (url.pathname === '/api/rpc') {
      const { name } = request.postDataJSON() as { name: string };
      if (name === 'get_admin_staff_event_channels_v1') return json([]);
      if (!state.allowed) return json({}, 403);
      if (name === 'portal_platform_health_summary_v1')
        return json({
          enabled: true,
          available: true,
          observed_at: new Date().toISOString(),
          stale: false,
          operational: { available: true, healthy: true },
          workflows: { available: false, enabled: false },
        });
      if (name === 'portal_platform_health_v1') {
        state.reads++;
        if (state.fail) return json({}, 503);
        const value = healthFixture(Date.now() + state.clockOffset);
        if (state.empty) value.sentry.issues = [];
        const progress = progressFixture(
          new Date(
            Date.now() + state.clockOffset - (state.progressMode === 'stale' ? 181000 : 0),
          ).toISOString(),
        );
        const details = incidentsFixture(
          new Date(
            Date.now() + state.clockOffset - (state.incidentMode === 'stale' ? 181000 : 0),
          ).toISOString(),
        );
        if (state.incidentMode === 'recovered') {
          details.open_signals = [];
          details.incidents[0]!.ended_reason = 'recovered';
          details.incidents[0]!.ended_at = details.observed_at;
          details.last_attempt.outcome = 'succeeded';
          details.latest.forEach((item) => {
            item.state = 'passed';
            item.reason = null;
          });
        }
        return json({
          ...value,
          workflows: {
            progress:
              state.progressMode === 'failed'
                ? { ...progress, cleanup: { status: 'unavailable' } }
                : {
                    ...progress,
                    details:
                      state.incidentMode === 'unavailable' ? { status: 'unavailable' } : details,
                  },
          },
        });
      }
      if (name === 'get_admin_event_health_history_v1') return json(historyFixture());
      state.unexpected.push(name);
      return route.abort();
    }
    if (request.method() !== 'GET') {
      state.unexpected.push(url.pathname);
      return route.abort();
    }
    const asset = await releaseAsset(url.pathname);
    if (!asset) throw Error('Exact Staging package is required');
    return route.fulfill(asset);
  });
  return state;
}

test('health overview drills into evidence and fits desktop and small screens', async ({
  page,
}) => {
  const state = await fixture(page);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(origin + '/#/administration/health');
  await expect(page.getByRole('heading', { name: 'Platform health', exact: true })).toBeVisible();
  await page
    .getByRole('region', { name: 'Needs attention' })
    .getByRole('button', { name: 'Review app issues' })
    .click();
  await expect(page.getByRole('tabpanel')).toBeFocused();
  await expect(page.getByText('Synthetic foreground timeout', { exact: true })).toBeVisible();
  await page.getByRole('tab', { name: 'Delivery', exact: true }).click();
  await expect(page.getByRole('rowheader', { name: /^Synthetic Doji summary/ })).toBeVisible();
  await page.getByRole('tab', { name: 'Coverage', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Not fully measured' })).toBeVisible();
  await page.getByRole('tab', { name: 'Overview', exact: true }).click();
  const accessibility = await new AxeBuilder({ page }).include('[role="tabpanel"]').analyze();
  expect(accessibility.violations).toEqual([]);
  for (const width of [1920, 1366, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 1000 });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), {
        message: `No horizontal page overflow at ${width}px`,
      })
      .toBe(true);
    await expect(page.getByRole('button', { name: 'Details for App errors' })).toBeVisible();
  }
  const navigation = page.getByRole('button', { name: 'Open navigation', exact: true });
  await navigation.click();
  await expect(page.getByRole('navigation', { name: 'Workspace navigation' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(navigation).toBeFocused();
  await navigation.click();
  await page.getByRole('navigation', { name: 'Workspace navigation' }).getByRole('link', { name: 'Platform health' }).click();
  await expect(page.getByRole('navigation', { name: 'Workspace navigation' })).not.toBeVisible();
  await expect
    .poll(() =>
      page.getByRole('tabpanel').evaluate((element) => element.scrollWidth <= element.clientWidth),
    )
    .toBe(true);
  expect(state.unexpected).toEqual([]);
  expect(state.errors).toEqual([]);
});

test('incident failure, stale data and recovery reconcile without reloading the page', async ({
  page,
}) => {
  await page.clock.install();
  const state = await fixture(page);
  await page.goto(origin + '/#/administration/health');
  await page.getByRole('tab', { name: 'Incidents', exact: true }).click();
  const region = page.getByRole('region', { name: 'Readiness and cleanup incidents' });
  await expect(region.getByText('Unresolved', { exact: true })).toBeVisible();
  await expect(region.getByText(/Cleanup attempt failed · Post media/)).toBeVisible();
  expect(
    (
      await new AxeBuilder({ page })
        .include('[aria-label="Readiness and cleanup incidents"]')
        .analyze()
    ).violations,
  ).toEqual([]);
  for (const mode of ['unavailable', 'stale', 'recovered'] as const) {
    state.incidentMode = mode;
    state.clockOffset += 61000;
    await page.clock.fastForward(61000);
    await expect(
      region.getByText(
        mode === 'unavailable'
          ? /Incident tracking unavailable/
          : mode === 'stale'
            ? /Reading outdated/
            : /^Recovered /,
      ),
    ).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Incidents', exact: true })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  }
  expect(state.unexpected).toEqual([]);
  expect(state.errors).toEqual([]);
});

test('cached health refresh updates the selected view without navigation and failed reads are not empty', async ({
  page,
}) => {
  await page.clock.install();
  const state = await fixture(page);
  await page.goto(origin + '/#/administration/health');
  await page.getByRole('tab', { name: 'App issues', exact: true }).click();
  await expect(page.getByText('Synthetic foreground timeout', { exact: true })).toBeVisible();
  const reads = state.reads;
  state.empty = true;
  await page.clock.fastForward(61000);
  await expect.poll(() => state.reads).toBeGreaterThan(reads);
  await expect(
    page.getByText('No unresolved issues returned by this query.', { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('tab', { name: 'App issues', exact: true })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  state.fail = true;
  await page.getByRole('button', { name: 'Refresh', exact: true }).click();
  await expect(
    page.getByText('Health readings could not be loaded. This does not mean the app is down.'),
  ).toBeVisible();
  await expect(
    page.getByText('No unresolved issues returned by this query.', { exact: true }),
  ).toHaveCount(0);
  state.fail = false;
  await page.getByRole('button', { name: 'Refresh', exact: true }).click();
  await expect(
    page.getByText('No unresolved issues returned by this query.', { exact: true }),
  ).toBeVisible();
  expect(state.unexpected).toEqual([]);
  expect(state.errors).toEqual([]);
});

test('health evidence is never requested without Operations permission', async ({ page }) => {
  const state = await fixture(page, false);
  await page.goto(origin + '/#/administration/health');
  await expect(page.getByText('Platform health access is unavailable.')).toBeVisible();
  expect(state.reads).toBe(0);
  expect(state.unexpected).toEqual([]);
  expect(state.errors).toEqual([]);
});

test('Administration shows only permitted destinations without requesting employee data', async ({ page }) => {
  const state = await fixture(page);
  await page.goto(origin + '/#/administration');
  await expect(page.getByRole('link', { name: 'View platform health' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Manage access & groups' })).toHaveCount(0);
  expect(state.reads).toBe(0);
  await page.getByRole('link', { name: 'View platform health' }).click();
  await expect(page.getByRole('heading', { name: 'Platform health', exact: true })).toBeVisible();
  expect(state.unexpected).toEqual([]); expect(state.errors).toEqual([]);
});

test('readiness and cleanup recover automatically without replacing the selected view', async ({
  page,
}) => {
  await page.clock.install();
  const state = await fixture(page);
  await page.goto(origin + '/#/administration/health');
  await page.getByRole('tab', { name: 'Backend & cleanup', exact: true }).click();
  const cleanup = page.getByRole('region', { name: 'Cleanup progress' });
  await expect(cleanup.getByText('Media · 2 queued')).toBeVisible();
  const accessibility = await new AxeBuilder({ page })
    .include('[aria-label="Doji readiness"]')
    .include('[aria-label="Cleanup progress"]')
    .analyze();
  expect(accessibility.violations).toEqual([]);
  for (const mode of ['failed', 'stale', 'ready'] as const) {
    state.progressMode = mode;
    state.clockOffset += 61000;
    await page.clock.fastForward(61000);
    if (mode === 'failed') await expect(cleanup.getByText(/Reading unavailable/)).toBeVisible();
    else if (mode === 'stale') await expect(cleanup.getByText(/Reading outdated/)).toBeVisible();
    else await expect(cleanup.getByText('Media · 2 queued')).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Backend & cleanup' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  }
  expect(state.unexpected).toEqual([]);
  expect(state.errors).toEqual([]);
});
