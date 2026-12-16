import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
const base = 'http://127.0.0.1:4310/workspace-preview.html#';
test.beforeEach(async ({ page }) => {
  await page.route('**/*', (route) => {
    if (
      new URL(route.request().url()).origin === 'http://127.0.0.1:4310' &&
      route.request().method() === 'GET'
    )
      return route.continue();
    throw Error('Unexpected request: ' + route.request().url());
  });
});
test('MUI calendar follows both themes, supports clearing and blocks invalid optional dates', async ({
  page,
}, info) => {
  for (const mode of ['Light', 'Dark']) {
    await page.goto(base + '/employee/settings');
    await page.reload();
    await page.getByRole('button', { name: mode, exact: true }).click();
    await page.goto(base + '/moderation/reports/RPT-1041');
    await page.getByRole('button', { name: 'Assign to me', exact: true }).click();
    await page.getByRole('button', { name: 'Confirm assignment' }).click();
    await page.getByRole('button', { name: 'Actions', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Request information', exact: true }).click();
    const form = page.getByRole('dialog', { name: 'Request information', exact: true });
    await expect(form.getByRole('textbox', { name: 'Decision reason' })).toHaveCount(0);
    await expect(page.locator('input[type="date"]')).toHaveCount(0);
    await form
      .getByRole('textbox', { name: 'Information requested' })
      .fill('Please provide the missing conversation context.');
    const date = form.getByRole('group', { name: 'Follow-up date (optional)', exact: true });
    for (const [name, value] of [
      ['Month', '11'],
      ['Day', '23'],
      ['Year', '2026'],
    ] as const) {
      const section = date.getByRole('spinbutton', { name, exact: true });
      await section.click();
      await section.pressSequentially(value);
    }
    await form.getByRole('button', { name: /^Choose date/ }).click();
    await expect(page.getByRole('grid')).toBeVisible();
    await page.screenshot({
      path: info.outputPath(mode + '-mui-calendar.png'),
      animations: 'disabled',
    });
    expect(
      (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze())
        .violations,
    ).toEqual([]);
    await page.getByRole('gridcell', { name: '24', exact: true }).click();
    await expect(date.getByRole('spinbutton', { name: 'Day', exact: true })).toHaveText('24');
    const year = date.getByRole('spinbutton', { name: 'Year', exact: true });
    await year.click();
    await year.pressSequentially('1800');
    await form.getByRole('button', { name: 'Request information', exact: true }).click();
    await expect(form).toBeVisible();
    await expect(
      form.getByText('Enter a valid date between 1900 and 2099, or clear it.'),
    ).toBeVisible();
    await date.hover();
    await form.getByRole('button', { name: 'Clear', exact: true }).click();
    await form.getByRole('button', { name: 'Request information', exact: true }).click();
    await expect(form).toHaveCount(0);
    await expect(page.getByText('Information needed', { exact: true })).toBeVisible();
  }
});
test('priority validates its own reason and preserves the review target', async ({ page }) => {
  await page.goto(base + '/moderation/reports/RPT-1041');
  await page.getByRole('button', { name: 'Assign to me', exact: true }).click();
  await page.getByRole('button', { name: 'Confirm assignment' }).click();
  await page.getByRole('button', { name: 'Change priority', exact: true }).click();
  const form = page.getByRole('dialog', { name: 'Change priority', exact: true });
  await expect(form.getByRole('button', { name: 'Save priority' })).toBeDisabled();
  await form.getByRole('combobox', { name: 'Priority', exact: true }).click();
  await page.getByRole('option', { name: 'Urgent', exact: true }).click();
  await form.getByRole('button', { name: 'Save priority' }).click();
  await expect(form.getByText('Enter 10–1,000 characters.')).toBeVisible();
  await form
    .getByRole('textbox', { name: 'Priority reason' })
    .fill('New context requires immediate review.');
  await form.getByRole('button', { name: 'Save priority' }).click();
  await expect(form).toHaveCount(0);
  await expect(page.locator('[data-report-sidebar]')).toContainText('Priority: Urgent');
  await expect(page.getByText('Overdue by 1 hour', { exact: true })).toBeVisible();
  await page.getByRole('tab', { name: 'Activity', exact: true }).click();
  await expect(page.getByText(/^Change priority: Urgent/)).toHaveCount(1);
});
