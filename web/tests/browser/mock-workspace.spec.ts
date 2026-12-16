import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.beforeEach(async ({ page }) => {
  await page.route('**/*', (route) => {
    const request = route.request();
    if (new URL(request.url()).origin === 'http://127.0.0.1:4310' && request.method() === 'GET')
      return route.continue();
    throw new Error(
      'Unexpected external request or write: ' + request.method() + ' ' + request.url(),
    );
  });
  await page.goto('http://127.0.0.1:4310/workspace-preview.html#/moderation');
});

test('overview and compact navigation remain accessible', async ({ page }, info) => {
  await expect(page.getByRole('heading', { name: 'Good to see you, Gavin.' })).toBeVisible();
  await expect(page.getByText('Browse work areas')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Open record', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Collapse navigation' }).click();
  await expect(page.getByRole('link', { name: 'Reports', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Onboarding', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Expand navigation' }).click();
  expect(
    (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze())
      .violations,
  ).toEqual([]);
  await page.screenshot({ path: info.outputPath('overview.png'), fullPage: true });
});

test('assignment, decisions and record return form one workflow', async ({ page }) => {
  await page.getByRole('link', { name: 'Submitted Dojis', exact: true }).first().click();
  const table = page.getByRole('grid', { name: 'Work records' });
  await expect(
    table.getByRole('columnheader').filter({ hasNot: page.getByRole('checkbox') }),
  ).toHaveText(['Record ID', 'Title', 'Status', 'Priority', 'Owner', 'Target']);
  await expect(
    page.locator('.MuiDataGrid-footerContainer').getByRole('combobox', { name: 'Rows per page:' }),
  ).toHaveCount(1);
  await expect(table.getByRole('combobox')).toHaveCount(0);
  await expect(table.getByRole('button', { name: 'Open', exact: true })).toHaveCount(0);
  await table.getByRole('link', { name: 'DJ-238', exact: true }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Find something that makes you smile' }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Back to records' }).click();
  await table.getByRole('link', { name: 'DJ-238', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Approve Doji' })).toBeDisabled();
  await page.getByRole('combobox', { name: 'Owner', exact: true }).click();
  await page.getByRole('option', { name: 'Gavin Fahey' }).click();
  await page.getByRole('button', { name: 'Confirm assignment' }).click();
  await page.getByRole('combobox', { name: 'Owner', exact: true }).click();
  await expect(page.getByRole('option', { name: 'Unassigned' })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Approve Doji' }).click();
  await page
    .getByRole('textbox', { name: 'Decision reason' })
    .fill('Safe and clear sample prompt.');
  await page.getByRole('button', { name: 'Confirm decision' }).click();
  await expect(page.getByText('Resolved: Safe and clear sample prompt.')).toBeVisible();
  await page.getByRole('link', { name: 'Back to records' }).click();
  await expect(table.getByRole('row').filter({ hasText: 'DJ-238' })).toContainText('Resolved');
  await page.getByRole('link', { name: 'My work', exact: true }).click();
  await expect(table.getByRole('row').filter({ hasText: 'DJ-238' })).toContainText('Resolved');
  await expect(table.getByRole('row').filter({ hasText: 'DJ-238' })).toContainText(
    'Submitted Doji',
  );
});

test('onboarding gates and directory agree across the mock experience', async ({ page }) => {
  await page.getByRole('button', { name: 'App launcher', exact: true }).click();
  await page.getByRole('dialog').getByRole('link', { name: /^HR / }).click();
  await page.getByRole('link', { name: 'Onboarding', exact: true }).click();
  await page.getByRole('link', { name: 'HR-031', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Continue mock setup' })).toHaveAttribute(
    'aria-disabled',
    'true',
  );
  await page.getByRole('checkbox', { name: 'Simulate required documents prepared' }).check();
  await page.getByRole('link', { name: 'Continue mock setup' }).click();
  for (let i = 0; i < 4; i++) {
    await page.getByRole('checkbox', { name: 'Mark this step complete in the preview' }).check();
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
  }
  await page.getByRole('link', { name: 'Review activation status' }).click();
  await expect(page.getByText('Ready for start date', { exact: true })).toBeVisible();
  await page.getByRole('combobox', { name: 'Activation scenario' }).click();
  await page.getByRole('option', { name: 'Provisioning failed' }).click();
  await expect(page.getByText('Access activation failed', { exact: true })).toBeVisible();
  await page.getByRole('combobox', { name: 'Activation scenario' }).click();
  await page.getByRole('option', { name: 'Start date reached' }).click();
  await expect(page.getByText('Active employee', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Employee directory', exact: true }).click();
  await expect(page.getByRole('link', { name: 'View profile for Avery Stone' })).toBeVisible();
});

test('directory hierarchy shows the whole reporting structure and returns to its table', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'App launcher', exact: true }).click();
  await page
    .getByRole('dialog')
    .getByRole('link', { name: /^Employee experience / })
    .click();
  await page.getByRole('link', { name: 'Employee directory', exact: true }).click();
  await page.setViewportSize({ width: 1024, height: 900 });
  await page.getByRole('button', { name: 'Hierarchy', exact: true }).click();
  const tree = page.getByRole('list', { name: 'Employee reporting hierarchy', exact: true });
  await expect(tree.getByRole('link')).toHaveCount(6);
  await expect(
    page.getByRole('list', { name: 'Reports to Gavin Fahey', exact: true }).getByRole('link'),
  ).toHaveCount(5);
  await expect(tree.getByText('5 direct reports')).toBeVisible();
  await page.getByRole('button', { name: 'Collapse reports for Gavin Fahey' }).click();
  await expect(tree.getByRole('link', { name: 'View profile for Casey Rivera' })).toBeHidden();
  await page.getByRole('button', { name: 'Expand reports for Gavin Fahey' }).click();
  await tree.getByRole('link', { name: 'View profile for Casey Rivera' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Casey Rivera' })).toBeVisible();
  await page.getByRole('link', { name: 'Back to directory' }).click();
  await expect(page.getByRole('button', { name: 'Hierarchy', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  expect(
    (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze())
      .violations,
  ).toEqual([]);
  await page.getByRole('button', { name: 'Table', exact: true }).click();
  await expect(
    page.getByRole('grid', { name: 'Employee directory' }).locator('.MuiDataGrid-row'),
  ).toHaveCount(6);
});

test('profile save failure preserves input; theme changes immediately', async ({ page }, info) => {
  await page.getByRole('button', { name: 'Your account' }).click();
  await page.getByRole('menuitem', { name: 'My profile', exact: true }).click();
  await page.getByRole('textbox', { name: 'Phone (optional)' }).fill('555-0100');
  await page.getByRole('switch', { name: 'Preview a save failure' }).check();
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Simulated save failure.', { exact: false })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Phone (optional)' })).toHaveValue('555-0100');
  await page.getByRole('switch', { name: 'Preview a save failure' }).uncheck();
  await page.getByRole('button', { name: 'Save changes' }).click();
  await page.getByRole('button', { name: 'Your account' }).click();
  await page.getByRole('menuitem', { name: 'Settings', exact: true }).click();
  await page.getByRole('button', { name: 'Light', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Light', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByRole('link', { name: 'Employee home', exact: true }).click();
  expect(
    (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze())
      .violations,
  ).toEqual([]);
  await page.screenshot({ path: info.outputPath('overview-light.png'), fullPage: true });
});

test('role preview removes inaccessible areas and real service actions remain absent', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Mock preview' }).click();
  await page.getByRole('menuitem', { name: 'Preview as Moderation reviewer' }).click();
  await expect(page.getByRole('link', { name: 'Onboarding', exact: true })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Platform health', exact: true })).toHaveCount(0);
  await page.getByRole('link', { name: 'My work', exact: true }).click();
  await expect(page.getByRole('grid', { name: 'Work records' })).not.toContainText('Prepare Avery');
  await page.goto('http://127.0.0.1:4310/workspace-preview.html#/health');
  await expect(page.getByRole('heading', { name: 'Page unavailable' })).toBeVisible();
  await page.reload();
  // A fresh page restores default fixtures; all health evidence is still explicitly synthetic.
  await expect(page.getByRole('heading', { name: 'Platform health', exact: true })).toBeVisible();
  await page.getByRole('combobox', { name: 'Sample state' }).click();
  await page.getByRole('option', { name: 'Unavailable', exact: true }).click();
  await expect(page.getByText('Health data unavailable.', { exact: false })).toBeVisible();
});

test('full-page views have accessible controls and no page overflow', async ({ page }, info) => {
  for (const [path, heading] of [
    ['/moderation/my-work', 'My work'],
    ['/work/DJ-238', 'Find something that makes you smile'],
    ['/directory', 'Employee directory'],
    ['/onboarding/avery.stone', 'Avery Stone'],
    ['/access', 'Access & groups'],
    ['/me/security', 'Security'],
  ]) {
    await page.goto('http://127.0.0.1:4310/workspace-preview.html#' + path);
    await expect(
      page.getByRole('heading', { name: heading!, exact: true, level: 1 }),
    ).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    expect(
      (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze())
        .violations,
    ).toEqual([]);
    await page.screenshot({
      path: info.outputPath(path!.replaceAll('/', '-') + '.png'),
      fullPage: true,
    });
  }
});
