import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.beforeEach(async ({ page }) => {
  await page.route('**/*', (route) => {
    const request = route.request();
    if (new URL(request.url()).origin === 'http://127.0.0.1:4310' && request.method() === 'GET')
      return route.continue();
    throw new Error('Unexpected request: ' + request.method() + ' ' + request.url());
  });
  await page.goto('http://127.0.0.1:4310/workspace-preview.html#/onboarding');
});

test('accepted-hire creation, access preparation and activation use the same employee', async ({
  page,
}, info) => {
  await page.getByRole('link', { name: 'New employee', exact: true }).click();
  await page.getByRole('textbox', { name: 'Full name', exact: true }).fill('Jamie Park');
  await page.getByRole('textbox', { name: 'Username', exact: true }).fill('jamie.park');
  await page.getByRole('checkbox', { name: 'The offer has been accepted' }).check();
  await page.getByRole('button', { name: 'Save employee draft' }).click();
  await expect(page.getByRole('heading', { name: 'Jamie Park', level: 1 })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Continue mock setup' })).toHaveAttribute(
    'aria-disabled',
    'true',
  );
  await page.getByRole('button', { name: 'App launcher', exact: true }).click();
  await page
    .getByRole('dialog')
    .getByRole('link', { name: /^Administration / })
    .click();
  await page.getByRole('link', { name: 'Access & groups', exact: true }).click();
  await page.getByRole('combobox', { name: 'Employee', exact: true }).click();
  await page.getByRole('option', { name: 'Jamie Park' }).click();
  await expect(page.getByText('Preparing · No access', { exact: true })).toBeVisible();
  await page.getByRole('combobox', { name: 'Access package', exact: true }).click();
  await page.getByRole('option', { name: 'Platform observer', exact: true }).click();
  await page.getByRole('button', { name: 'Save prepared access' }).click();
  await page
    .getByRole('textbox', { name: 'Reason', exact: true })
    .fill('Test platform observation role');
  await page.getByRole('button', { name: 'Confirm access change' }).click();
  await page.getByRole('button', { name: 'App launcher', exact: true }).click();
  await page.getByRole('dialog').getByRole('link', { name: /^HR / }).click();
  await page.getByRole('link', { name: 'Onboarding', exact: true }).click();
  await page.getByRole('link', { name: 'HR-032', exact: true }).click();
  await expect(page.getByRole('combobox', { name: 'Prepared access package' })).toContainText(
    'Platform observer',
  );
  await page
    .getByRole('textbox', { name: 'Personal email', exact: true })
    .fill('jamie@example.com');
  await page.getByRole('textbox', { name: 'Team', exact: true }).fill('Engineering');
  await page.getByRole('textbox', { name: 'Job title', exact: true }).fill('Engineer');
  await page.getByLabel('Start date & time', { exact: true }).fill('2026-12-01T09:00');
  await page.getByRole('button', { name: 'Save hire details' }).click();
  await page.getByRole('checkbox', { name: 'Simulate required documents prepared' }).check();
  await page.getByRole('link', { name: 'Continue mock setup' }).click();
  await expect(
    page.getByRole('heading', { name: 'Welcome to Doji, Jamie Park', level: 1 }),
  ).toBeVisible();
  for (let i = 0; i < 4; i++) {
    await page.getByRole('checkbox', { name: 'Mark this step complete in the preview' }).check();
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
  }
  await page.getByRole('link', { name: 'Review activation status' }).click();
  await expect(page.getByText('Ready for start date', { exact: true })).toBeVisible();
  await page.getByRole('combobox', { name: 'Activation scenario' }).click();
  await page.getByRole('option', { name: 'Start date reached' }).click();
  await expect(page.getByText('Active employee', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'All onboarding records' }).click();
  await page.getByRole('link', { name: 'HR-031', exact: true }).click();
  await expect(page.getByText('Employee setup: 0 of 4 steps complete')).toBeVisible();
  await page.getByRole('link', { name: 'Employee directory', exact: true }).click();
  await page.getByRole('combobox', { name: 'Rows per page:' }).click();
  await page.getByRole('option', { name: '5', exact: true }).click();
  await page.getByRole('button', { name: 'Go to next page' }).click();
  await expect(page.getByRole('link', { name: 'View profile for Jamie Park' })).toBeVisible();
  await page.screenshot({ path: info.outputPath('created-employee.png'), fullPage: true });
});

test('duplicate validation and navigation retain the unsaved draft', async ({ page }, info) => {
  await page.getByRole('link', { name: 'New employee', exact: true }).click();
  await page.getByRole('textbox', { name: 'Full name', exact: true }).fill('Another Jordan');
  await page.getByRole('textbox', { name: 'Username', exact: true }).fill('JORDAN.LEE');
  await page.getByRole('checkbox', { name: 'The offer has been accepted' }).check();
  await page.getByRole('button', { name: 'Save employee draft' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'already belongs' })).toBeVisible();
  await page.getByRole('link', { name: 'Back without saving' }).click();
  await page.getByRole('link', { name: 'New employee', exact: true }).click();
  await expect(page.getByRole('textbox', { name: 'Full name', exact: true })).toHaveValue(
    'Another Jordan',
  );
  expect(
    (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze())
      .violations,
  ).toEqual([]);
  await page.screenshot({ path: info.outputPath('new-employee.png'), fullPage: true });
});
