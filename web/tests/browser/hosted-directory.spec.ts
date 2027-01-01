import { expect, test, type Page } from '@playwright/test';
import { hostedAccessFixture } from './hosted-access.fixture';
import { directoryPerson } from '../employee-directory-fixture';
import { teamActor } from '../team-fixture';

const origin = 'https://admin-staging.dojipro.com';
async function directory(page: Page) {
  const access = await hostedAccessFixture(page);
  const state = { failure: 0, rows: [structuredClone(directoryPerson)], reads: [] as string[] };
  await page.route(origin + '/api/session', route => route.fulfill({ json: {
    signedIn: true, assurance: 'aal2', csrf: 'c'.repeat(43),
    operator: { user_id: teamActor, display_name: 'Synthetic teammate', capabilities: { moderation_read: true } },
  } }));
  await page.route(origin + '/api/rpc', async route => {
    const call = route.request().postDataJSON() as { name: string; args: Record<string, unknown> };
    state.reads.push(call.name);
    if (!call.name.startsWith('employee_people_')) return route.fallback();
    if (state.failure) return route.fulfill({ status: state.failure, json: {} });
    if (call.name === 'employee_people_self_v1' || call.name === 'employee_people_record_v1') {
      const id = call.name === 'employee_people_self_v1' ? teamActor : call.args.p_id;
      return route.fulfill({ json: { record: state.rows.find(row => row.id === id) ?? null } });
    }
    if (call.name === 'employee_people_page_v1') {
      const rows = state.rows.filter(row => row.name.includes(String(call.args.p_search ?? '')) &&
        (!call.args.p_after || row.id > String(call.args.p_after)) &&
        (call.args.p_view !== 'reports' || row.managerId === call.args.p_manager));
      return route.fulfill({ json: { items: rows.slice(0, 20), hasMore: rows.length > 20 } });
    }
    access.unexpected.push(call.name); return route.abort();
  });
  return { access, state };
}

test('packaged employee work and directory use professional reads without private HR', async ({ page }) => {
  const { access, state } = await directory(page);
  await page.goto(origin + '/#/employee/profile');
  await expect(page.getByText('Coordinator', { exact: true })).toBeVisible();
  await expect(page.getByText('work@example.test', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'View direct reports', exact: true }).click();
  await expect(page.getByText('No direct reports.')).toBeVisible();
  await page.getByRole('button', { name: 'Table', exact: true }).click();
  await page.getByRole('textbox', { name: 'Search employees' }).fill('No match');
  await expect(page.getByText('No matching employees.')).toBeVisible();
  await page.getByRole('textbox', { name: 'Search employees' }).fill('Synthetic');
  await page.getByRole('link', { name: /Synthetic teammate.*work@example.test/ }).click();
  await expect(page.getByText('Coordinator', { exact: true })).toBeVisible();
  expect(state.reads.filter(name => !name.startsWith('employee_people_')))
    .toEqual(['get_admin_staff_event_channels_v1']);
  expect(access.commands).toEqual([]);
  expect(access.unexpected).toEqual([]); expect(access.errors).toEqual([]);
  for (const width of [1440, 768, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});

test('packaged employee read failure is not empty and recovers by explicit retry', async ({ page }) => {
  const { access, state } = await directory(page); state.failure = 503;
  await page.goto(origin + '/#/employee/profile');
  await expect(page.getByText('Work information could not be loaded.')).toBeVisible();
  await expect(page.getByText('This employee is no longer in the directory.')).toHaveCount(0);
  state.failure = 0;
  await page.getByRole('button', { name: 'Retry', exact: true }).click();
  await expect(page.getByText('Coordinator', { exact: true })).toBeVisible();
  expect(access.unexpected).toEqual([]); expect(access.errors).toEqual([]);
});
