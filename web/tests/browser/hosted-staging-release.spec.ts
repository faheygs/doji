import { test, expect, type Page } from '@playwright/test';
import { releaseAsset } from './release-asset';

const origin = 'https://admin-staging.dojipro.com';
async function fixture(page: Page, authenticated: boolean) {
  const unexpected: string[] = [];
  const runtimeErrors: string[] = [];
  page.on('pageerror', (error) => runtimeErrors.push(error.message));
  await page.routeWebSocket('**/*', (socket) => socket.close());
  await page.route('**/*', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== origin) {
      unexpected.push(url.origin);
      return route.abort();
    }
    if (url.pathname === '/api/session')
      return route.fulfill({
        status: authenticated ? 200 : 401,
        json: authenticated
          ? {
              signedIn: true,
              assurance: 'aal2',
              csrf: 'c'.repeat(43),
              operator: {
                user_id: '10000000-0000-4000-8000-000000000001',
                display_name: 'Synthetic reviewer',
                capabilities: {},
              },
            }
          : {},
      });
    if (request.method() !== 'GET') {
      unexpected.push(url.pathname);
      return route.abort();
    }
    const asset = await releaseAsset(url.pathname);
    if (!asset) throw Error('Exact Staging package is required');
    return route.fulfill(asset);
  });
  return { unexpected, runtimeErrors };
}

test('packaged Staging restores the redesigned workspace and preserves permission boundaries', async ({
  page,
}) => {
  const result = await fixture(page, true);
  await page.goto(origin);
  await expect(page.getByRole('heading', { name: 'Good to see you, Synthetic.' })).toBeVisible();
  await expect(page.getByText('Moderation overview permission required.')).toBeVisible();
  await page
    .getByRole('region', { name: 'Reports', exact: true })
    .getByRole('link', { name: 'View reports', exact: true })
    .click();
  await expect(page).toHaveURL(origin + '/#/moderation/reports');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Reports', exact: true })).toBeVisible();
  expect(result.unexpected).toEqual([]);
  expect(result.runtimeErrors).toEqual([]);
});

test('packaged Staging keeps anonymous visitors at employee login without data requests', async ({
  page,
}) => {
  const result = await fixture(page, false);
  await page.goto(origin);
  await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
  await expect(page.getByLabel('Work email')).toBeVisible();
  await expect(page.getByRole('note', { name: 'Staging environment' })).toBeVisible();
  expect(result.unexpected).toEqual([]);
  expect(result.runtimeErrors).toEqual([]);
});
