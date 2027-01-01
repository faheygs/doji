import { test, expect, type Page } from '@playwright/test';
import { releaseAsset } from './release-asset';
import { hostedAccessFixture } from './hosted-access.fixture';
import { installOfflineRealtime } from './offline-realtime';

const origin = 'https://admin-staging.dojipro.com';
test('Administration overview scopes directory counts, links access and recovers a failed read', async ({ page }) => {
  const state = await hostedAccessFixture(page);
  const employee = state.employees[0]!;
  state.employees = Array.from({ length: 100 }, (_, index) => ({ ...employee,
    user_id: `10000000-0000-4000-8000-${String(index).padStart(12, '0')}`,
    username: `synthetic${index}@example.test`, status: index < 98 ? 'active' : index === 98 ? 'pending' : 'disabled' }));
  state.failRead = true;
  await page.goto(origin + '/#/administration');
  await expect(page.getByText('Employee counts are unavailable.')).toBeVisible();
  await expect(page.getByText(/98 active/)).toHaveCount(0);
  state.failRead = false;
  await page.getByRole('button', { name: 'Retry', exact: true }).click();
  await expect(page.getByText('98 active · 1 pending · 1 disabled')).toBeVisible();
  await expect(page.getByText('In the returned directory, limited to 100 employees. Not a whole-team total.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'View platform health' })).toHaveCount(0);
  for (const width of [1440, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  await page.getByRole('link', { name: 'Manage access & groups' }).click();
  await expect(page.getByRole('textbox', { name: 'Search active employees' })).toBeVisible();
  expect(state.commands).toEqual([]); expect(state.errors).toEqual([]); expect(state.unexpected).toEqual([]);
});

async function fixture(page: Page, authenticated: boolean) {
  await installOfflineRealtime(page);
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

test('packaged access saves directly with no reason or dialog and retries the identical selection', async ({ page }) => {
  const state = await hostedAccessFixture(page);
  await page.goto(origin + '/#/administration/access');
  await page.getByRole('link', { name: /Synthetic employee/ }).click();
  await page.getByRole('checkbox', { name: 'Operations', exact: true }).uncheck();
  await page.getByRole('checkbox', { name: 'Moderation reviewer', exact: true }).check();
  state.failSave = true;
  await page.getByRole('button', { name: 'Update access', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Retry save', exact: true })).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('textbox', { name: 'Reason', exact: true })).toHaveCount(0);
  await expect(page.getByRole('checkbox', { name: 'Moderation reviewer', exact: true })).toBeDisabled();
  expect(state.commands).toHaveLength(1);
  expect(state.commands[0]).toMatchObject({ action: 'replace', roles: ['moderator'], reason: '' });
  state.failSave = false;
  await page.getByRole('button', { name: 'Retry save', exact: true }).click();
  await expect(page.getByText('Saved.', { exact: true })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: 'Moderation reviewer', exact: true })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'Operations', exact: true })).not.toBeChecked();
  await expect(page.getByRole('button', { name: 'Update access', exact: true })).toBeDisabled();
  expect(state.commands).toHaveLength(2);
  expect(state.commands[1]).toEqual(state.commands[0]);
  expect(state.unexpected).toEqual([]);
  expect(state.errors).toEqual([]);
});

test('packaged access supports employee search, group cards, membership and identical retry', async ({ page }) => {
  const state = await hostedAccessFixture(page);
  await page.goto(origin + '/#/administration/access');
  await page.getByRole('textbox', { name: 'Search active employees' }).fill('Synthetic');
  await page.getByRole('link', { name: /Synthetic employee/ }).click();
  await expect(page.getByRole('heading', { name: 'Access', exact: true })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: 'Operations', exact: true })).toBeChecked();
  await expect(page.getByRole('heading', { name: 'Groups', exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Back', exact: true }).click();
  await page.getByRole('tab', { name: 'Groups', exact: true }).click();
  await expect(page.getByText('No groups yet. Create a group to get started.')).toBeVisible();
  await page.getByRole('link', { name: 'Create New', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Create group', exact: true })).toBeDisabled();
  await page.getByRole('textbox', { name: 'Group name' }).fill('Synthetic reviewers');
  await page.getByRole('textbox', { name: 'Search employees' }).fill('employee@example.test');
  await page.getByRole('menuitemcheckbox', { name: /Synthetic employee/ }).click();
  await page.getByRole('button', { name: 'Add selected employees' }).click();
  await expect(page.getByRole('menu', { name: 'Members (1)' })).toBeVisible();
  state.failSave = true;
  await page.getByRole('button', { name: 'Create group', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Retry save', exact: true })).toBeVisible();
  expect(state.commands).toHaveLength(1);
  expect(state.commands[0]?.reason).toBe('');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  state.failSave = false;
  await page.getByRole('button', { name: 'Retry save', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Synthetic reviewers', exact: true })).toBeVisible();
  expect(state.commands[1]).toEqual(state.commands[0]);
  await page.getByRole('menuitemcheckbox', { name: /Synthetic employee/ }).click();
  await page.getByRole('button', { name: 'Remove selected members' }).click();
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Saved.', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Back', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Synthetic reviewers 0 members' })).toBeVisible();
  expect(state.commands).toHaveLength(3);
  expect(state.unexpected).toEqual([]); expect(state.errors).toEqual([]);
});

test('packaged access distinguishes a failed read from empty groups and retries without a write', async ({ page }) => {
  const state = await hostedAccessFixture(page); state.failRead = true;
  await page.goto(origin + '/#/administration/access?tab=groups');
  await expect(page.getByText('Employee access could not be loaded.')).toBeVisible();
  await expect(page.getByText('No groups yet. Create a group to get started.')).toHaveCount(0);
  state.failRead = false;
  await page.getByRole('button', { name: 'Retry', exact: true }).click();
  await expect(page.getByText('No groups yet. Create a group to get started.')).toBeVisible();
  expect(state.commands).toEqual([]);
  expect(state.unexpected).toEqual([]); expect(state.errors).toEqual([]);
});
