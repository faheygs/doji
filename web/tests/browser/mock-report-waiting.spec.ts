import { expect, test, type Page } from '@playwright/test';

async function choose(page: Page, label: string) {
  await page.getByRole('button', { name: 'Actions', exact: true }).click();
  await page.getByRole('menuitem', { name: label, exact: true }).click();
}
async function select(page: Page, label: string, option: string) {
  await page.getByRole('combobox', { name: label, exact: true }).click();
  await page.getByRole('option', { name: option, exact: true }).click();
}
async function confirm(page: Page, label: string) {
  await page.getByRole('dialog').getByRole('button', { name: label, exact: true }).click();
}

test('waiting-state emergency protection retains the request and does not unlock final decisions', async ({
  page,
}, info) => {
  await page.route('**/*', (route) => {
    if (
      new URL(route.request().url()).origin === 'http://127.0.0.1:4310' &&
      route.request().method() === 'GET'
    )
      return route.continue();
    throw Error('Unexpected request: ' + route.request().url());
  });
  await page.goto('http://127.0.0.1:4310/workspace-preview.html#/moderation/reports/RPT-1041');
  await page.getByRole('button', { name: 'Assign to me' }).click();
  await page.getByRole('button', { name: 'Confirm assignment' }).click();
  await choose(page, 'Request information');
  await expect(page.getByRole('textbox', { name: 'Decision reason' })).toHaveCount(0);
  await page
    .getByRole('textbox', { name: 'Information requested' })
    .fill('Please supply the original conversation context.');
  await confirm(page, 'Request information');
  await page.getByRole('button', { name: 'Actions', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('menuitem')).toHaveText([
    'Escalate review',
    'Record response',
    'Urgent quarantine for safety review',
  ]);
  await page.screenshot({
    path: info.outputPath('waiting-actions.png'),
    fullPage: true,
    animations: 'disabled',
  });
  await page.getByRole('menuitem', { name: 'Escalate review', exact: true }).click();
  await expect(page.getByRole('textbox', { name: 'Member notice' })).toHaveCount(0);
  await page
    .getByRole('textbox', { name: 'Escalation reason' })
    .fill('Needs prompt attention while the reporter supplies context.');
  await confirm(page, 'Escalate review');
  await expect(page.getByText('Information needed', { exact: true })).toBeVisible();
  await page.getByRole('tab', { name: 'Evidence', exact: true }).click();
  await expect(page.getByText('Visibility: Visible', { exact: true })).toBeVisible();
  await choose(page, 'Urgent quarantine for safety review');
  await select(page, 'Suspected policy violation', 'violence threats');
  await select(page, 'Severity', 'Level 3 — Emergency or apparently illegal');
  await page
    .getByRole('textbox', { name: 'Decision reason' })
    .fill(
      'The visible threat requires immediate protection while the missing context is requested.',
    );
  await page
    .getByRole('textbox', { name: 'Member notice' })
    .fill('This content is temporarily hidden for restricted safety review.');
  await confirm(page, 'Urgent quarantine for safety review');
  await expect(page.getByText('Information needed', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Awaiting information', exact: true })).toBeVisible();
  await expect(page.getByText(/^Please supply/)).toBeVisible();
  await page.getByRole('button', { name: 'Actions', exact: true }).click();
  await expect(page.getByRole('menuitem')).toHaveText(['Escalate review', 'Record response']);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Actions', exact: true })).toBeFocused();
  await choose(page, 'Record response');
  await page
    .getByRole('textbox', { name: 'Response received' })
    .fill('Requester provided the original conversation through the receipt.');
  await confirm(page, 'Record response');
  await expect(page.getByText('In progress', { exact: true })).toBeVisible();
  await page.getByRole('tab', { name: 'Evidence', exact: true }).click();
  await expect(page.getByText('Visibility: Quarantined', { exact: true })).toBeVisible();
});
