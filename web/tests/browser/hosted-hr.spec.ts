import { expect, test } from '@playwright/test';
import { hostedHrFixture } from './hosted-hr.fixture';
import { teamActor } from '../team-fixture';

const origin = 'https://admin-staging.dojipro.com';
test('packaged HR creates private onboarding, validates fields and preserves identical retry', async ({ page }) => {
  const state = await hostedHrFixture(page);
  await page.goto(origin + '/#/hr/onboarding');
  await expect(page.getByText('No onboarding records yet.')).toBeVisible();
  await page.getByRole('link', { name: 'Create New', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Create record', exact: true })).toBeDisabled();
  await page.getByRole('textbox', { name: 'Full name' }).fill('Synthetic onboarding');
  await page.getByRole('textbox', { name: 'Personal email' }).fill('invalid');
  await expect(page.getByText('Enter a valid email address.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Create record', exact: true })).toBeDisabled();
  await page.getByRole('textbox', { name: 'Personal email' }).fill('synthetic@example.test');
  state.failSave = true;
  await page.getByRole('button', { name: 'Create record', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Retry save', exact: true })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Full name' })).toBeDisabled();
  state.failSave = false;
  await page.getByRole('button', { name: 'Retry save', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Synthetic onboarding', exact: true })).toBeVisible();
  expect(state.commands).toHaveLength(2);
  expect(state.commands[1]).toEqual(state.commands[0]);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('textbox', { name: /Reason/ })).toHaveCount(0);
  await page.getByRole('combobox', { name: 'Status', exact: true }).click();
  await page.getByRole('option', { name: 'Cancelled', exact: true }).click();
  await expect(page.getByText('Saved.', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Save changes', exact: true }).click();
  await expect(page.getByText('Saved.', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Back', exact: true }).click();
  await expect(page.getByRole('cell', { name: 'Cancelled', exact: true })).toBeVisible();
  expect(state.access.commands).toEqual([]);
  expect(state.access.unexpected).toEqual([]); expect(state.access.errors).toEqual([]);
});

test('packaged HR reads fail explicitly and work edits stay separate from account access', async ({ page }) => {
  const state = await hostedHrFixture(page); state.failRead = true;
  await page.goto(origin + '/#/hr/directory');
  await expect(page.getByText('HR records could not be loaded.')).toBeVisible();
  await expect(page.getByText('No active employees.')).toHaveCount(0);
  state.failRead = false;
  await page.getByRole('button', { name: 'Retry', exact: true }).click();
  await page.getByRole('link', { name: /Synthetic employee/ }).click();
  await page.getByRole('textbox', { name: 'Team', exact: true }).fill('People');
  await page.getByRole('button', { name: 'Save changes', exact: true }).click();
  await expect(page.getByText('Saved.', { exact: true })).toBeVisible();
  expect(state.commands[0]).toMatchObject({ kind: 'employee', target: teamActor, data: { team: 'People' } });
  await page.getByRole('link', { name: 'View direct reports', exact: true }).click();
  await expect(page.getByText('Reports to Synthetic employee', { exact: true })).toBeVisible();
  await expect(page.getByText('No direct reports.')).toBeVisible();
  for (const width of [1440, 768, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  expect(state.access.commands).toEqual([]);
  expect(state.access.unexpected).toEqual([]); expect(state.access.errors).toEqual([]);
});
