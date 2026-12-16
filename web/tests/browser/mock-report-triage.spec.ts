import { expect, test, type Page } from '@playwright/test';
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
  await page.goto(base + '/moderation/reports/RPT-1041');
});
async function select(page: Page, label: string, option: string) {
  await page.getByRole('combobox', { name: label, exact: true }).click();
  await page.getByRole('option', { name: option, exact: true }).click();
}
async function action(page: Page, label: string) {
  await page.getByRole('button', { name: 'Actions', exact: true }).click();
  await page.getByRole('menuitem', { name: label, exact: true }).click();
}
async function assign(page: Page) {
  await page.getByRole('button', { name: 'Assign to me', exact: true }).click();
  await page.getByRole('button', { name: 'Confirm assignment' }).click();
}
async function reason(page: Page) {
  await page
    .getByRole('textbox', { name: 'Decision reason' })
    .fill('The exact comment and prior context were reviewed.');
}
async function confirm(page: Page) {
  await page.getByRole('dialog').locator('.MuiDialogActions-root button').last().click();
}
test('assignment, evidence, no-violation outcome and reopening form one case flow', async ({
  page,
}, info) => {
  await expect(page.getByRole('button', { name: 'Actions', exact: true })).toHaveCount(0);
  await assign(page);
  await expect(page.getByText('In progress', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: '3 reports on this target' }).click();
  await expect(page.getByText('RPT-1040', { exact: true })).toBeVisible();
  await page.getByRole('tab', { name: 'Review', exact: true }).click();
  await action(page, 'Close without action');
  await confirm(page);
  await expect(
    page.getByText('Enter a clear response of 10–1,000 characters.').first(),
  ).toBeVisible();
  await reason(page);
  await page
    .getByRole('textbox', { name: 'Member notice' })
    .fill('We reviewed this report and found no policy violation.');
  await confirm(page);
  await expect(page.getByText('Resolved', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Recorded decision' })).toBeVisible();
  await action(page, 'Reopen review');
  await reason(page);
  await confirm(page);
  await expect(page.getByText('In progress', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Actions', exact: true }).click();
  await expect(
    page.getByRole('menuitem', { name: 'Request information', exact: true }),
  ).toBeVisible();
  await page.keyboard.press('Escape');
  await page.screenshot({ path: info.outputPath('report-review.png'), fullPage: true });
});
test('information follow-up and retained draft do not reset deadlines', async ({ page }) => {
  await assign(page);
  await action(page, 'Request information');
  await expect(page.getByRole('textbox', { name: 'Decision reason' })).toHaveCount(0);
  await page
    .getByRole('textbox', { name: 'Information requested' })
    .fill('Please identify the additional comment you referred to.');
  const date = page.getByRole('group', { name: 'Follow-up date (optional)', exact: true });
  for (const [name, value] of [
    ['Month', '11'],
    ['Day', '23'],
    ['Year', '2026'],
  ] as const) {
    const section = date.getByRole('spinbutton', { name, exact: true });
    await section.click();
    await section.pressSequentially(value!);
  }
  await page.keyboard.press('Escape');
  await page.getByRole('link', { name: 'Back', exact: true }).click();
  await page.getByRole('link', { name: 'RPT-1041', exact: true }).click();
  await page.getByRole('tab', { name: 'Review', exact: true }).click();
  await action(page, 'Request information');
  await expect(date.getByRole('spinbutton', { name: 'Day', exact: true })).toHaveText('23');
  await expect(page.getByRole('textbox', { name: 'Information requested' })).toHaveValue(
    'Please identify the additional comment you referred to.',
  );
  await confirm(page);
  await expect(page.getByText('Information needed', { exact: true })).toBeVisible();
  await expect(page.getByText('Overdue by 1 hour', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Actions', exact: true }).click();
  await expect(page.getByRole('menuitem')).toHaveText([
    'Escalate review',
    'Record response',
    'Urgent quarantine for safety review',
  ]);
  await page.getByRole('menuitem', { name: 'Record response', exact: true }).click();
  await confirm(page);
  await expect(page.getByRole('dialog')).toHaveCount(1);
  await expect(page.getByText('Enter 10–1,000 characters.')).toBeVisible();
  await page
    .getByRole('textbox', { name: 'Response received' })
    .fill('The requester supplied the original comment and context.');
  await confirm(page);
  await expect(page.getByText('In progress', { exact: true })).toBeVisible();
});
test('restricted removal requires classification, confirmation and verification', async ({
  page,
}) => {
  await page.goto(base + '/moderation/removal-requests/SAFE-1042');
  await expect(page.getByText('Restricted evidence is hidden by default.')).toBeVisible();
  await page.getByRole('tab', { name: 'Review', exact: true }).click();
  await action(page, 'Remove reported content');
  await select(page, 'Policy finding', 'nonconsensual intimate imagery');
  await select(page, 'Severity', 'Level 2 — Serious violation');
  await select(page, 'Account consequence', 'Warning — keep account active');
  await reason(page);
  await page
    .getByRole('textbox', { name: 'Response for requester' })
    .fill('The reported target has been removed; verification is in progress.');
  await confirm(page);
  await expect(page.getByText('In progress', { exact: true })).toBeVisible();
  await action(page, 'Close as verified removal');
  await reason(page);
  await page
    .getByRole('textbox', { name: 'Response for requester' })
    .fill('The reported image and known identical copies have been removed.');
  await confirm(page);
  await expect(page.getByText('Record 20–1,000 characters of access verification.')).toBeVisible();
  await page
    .getByRole('textbox', { name: 'Access revocation verification' })
    .fill('Verified original and derivative URLs no longer provide access.');
  await page
    .getByRole('textbox', { name: 'Identical-copy review' })
    .fill('Reviewed the known copy set; none remain accessible.');
  await confirm(page);
  await expect(page.getByText('Resolved', { exact: true })).toBeVisible();
});
test('reassignment leaves My work without losing the record or clearing ownership', async ({
  page,
}) => {
  await assign(page);
  await page.getByRole('link', { name: 'My work', exact: true }).click();
  await page.getByRole('link', { name: 'RPT-1041', exact: true }).click();
  await select(page, 'Owner', 'Jordan Lee');
  await page
    .getByRole('textbox', { name: 'Reassignment reason' })
    .fill('Transferred for the next review shift.');
  await page.getByRole('button', { name: 'Confirm assignment' }).click();
  await expect(page).toHaveURL(/#\/moderation\/reports\/RPT-1041$/);
  await expect(
    page.getByRole('heading', { name: 'Repeated unwanted contact', exact: true }),
  ).toBeVisible();
  await page.getByRole('combobox', { name: 'Owner', exact: true }).click();
  await expect(page.getByRole('option', { name: 'Unassigned', exact: true })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.getByRole('tab', { name: 'Review', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Actions', exact: true })).toHaveCount(0);
  await page.getByRole('tab', { name: 'Activity', exact: true }).click();
  await expect(
    page.getByText(
      'Reassigned from Gavin Fahey to Jordan Lee — Transferred for the next review shift.',
      { exact: true },
    ),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Mock preview' }).click();
  await page.getByRole('menuitem', { name: 'Preview as Moderation reviewer' }).click();
  await page.goto(base + '/moderation/removal-requests/SAFE-1042');
  await expect(page.getByRole('heading', { name: 'Restricted review', exact: true })).toBeVisible();
  await expect(page.getByText('POST-482', { exact: true })).toHaveCount(0);
});
test('report layout uses native accessible controls in both themes', async ({ page }, info) => {
  for (const mode of ['Light', 'Dark']) {
    await page.goto(base + '/employee/settings');
    await page.getByRole('button', { name: mode, exact: true }).click();
    await page.goto(base + '/moderation/reports/RPT-1041');
    for (const width of [1366, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      for (const tab of ['Evidence', 'Review', 'Activity']) {
        await page.getByRole('tab', { name: tab, exact: true }).click();
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
          true,
        );
        expect(
          (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze())
            .violations,
        ).toEqual([]);
      }
    }
    await page.getByRole('tab', { name: 'Evidence' }).click();
    await page.screenshot({ path: info.outputPath(mode + '-report-evidence.png'), fullPage: true });
  }
});

test('action dialog is focused, accessible and commits once into a read-only summary', async ({
  page,
}, info) => {
  await assign(page);
  await page.getByRole('tab', { name: 'Review', exact: true }).click();
  await expect(page.locator('#report-panel-1').getByRole('textbox')).toHaveCount(0);
  await action(page, 'Request information');
  const dialog = page.getByRole('dialog', { name: 'Request information', exact: true });
  await expect(dialog).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(1);
  await expect(page.locator('#report-actions-menu')).toHaveCount(0);
  await expect(page.getByRole('menu')).toHaveCount(0);
  await expect(dialog.getByRole('textbox', { name: 'Information requested' })).toBeVisible();
  expect(
    (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze())
      .violations,
  ).toEqual([]);
  await expect(dialog.getByRole('textbox', { name: 'Decision reason' })).toHaveCount(0);
  await dialog
    .getByRole('textbox', { name: 'Information requested' })
    .fill('Please provide the complete conversation for this report.');
  await page.screenshot({
    path: info.outputPath('request-information-dialog.png'),
    animations: 'disabled',
  });
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Actions', exact: true })).toBeFocused();
  await expect(page.getByText('Information needed', { exact: true })).toHaveCount(0);
  await action(page, 'Request information');
  await expect(dialog.getByRole('textbox', { name: 'Information requested' })).toHaveValue(
    'Please provide the complete conversation for this report.',
  );
  await dialog.getByRole('button', { name: 'Request information', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(
    page.getByRole('heading', { name: 'Awaiting information', exact: true }),
  ).toBeVisible();
  await expect(page.locator('#report-panel-1').getByRole('textbox')).toHaveCount(0);
  await expect(
    page.getByText('Please provide the complete conversation for this report.', { exact: true }),
  ).toBeVisible();
  await page.screenshot({ path: info.outputPath('review-summary.png'), animations: 'disabled' });
  await page.getByRole('tab', { name: 'Activity', exact: true }).click();
  await expect(page.getByText(/^Request information\n/)).toHaveCount(1);
});

test('record actions stay grouped, panels align and cancelling preserves the record', async ({
  page,
}, info) => {
  await assign(page);
  await page.getByRole('tab', { name: 'Review', exact: true }).click();
  await expect(page.getByRole('combobox', { name: 'Outcome' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Discard draft' })).toHaveCount(0);
  await expect(page.locator('.MuiChip-root').filter({ hasText: 'In progress' })).toHaveCount(0);
  await expect(page.locator('[data-report-sidebar]')).toContainText('Status: In progress');
  await expect(page.getByRole('region', { name: 'Record header' })).toContainText('RPT-1041');
  await expect(page.getByRole('heading', { name: 'Scope of review' })).toHaveCount(0);
  for (const width of [1366, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate(() => window.scrollTo(0, 0));
    const panel = await page.locator('#report-panel-1').boundingBox();
    const sidebar = await page.locator('[data-report-sidebar]').boundingBox();
    expect(Math.abs(panel!.y - sidebar!.y)).toBeLessThan(2);
    await expect(
      page
        .getByRole('region', { name: 'Record header' })
        .getByRole('button', { name: 'Actions', exact: true }),
    ).toBeVisible();
  }
  await action(page, 'Request information');
  await page
    .getByRole('textbox', { name: 'Information requested' })
    .fill('Please provide the complete conversation for this report.');
  await page.keyboard.press('Escape');
  await action(page, 'Close without action');
  await expect(page.getByRole('dialog', { name: 'Discard unsaved changes?' })).toBeVisible();
  await page.getByRole('button', { name: 'Keep editing' }).click();
  await expect(page.getByRole('textbox', { name: 'Information requested' })).toHaveValue(
    'Please provide the complete conversation for this report.',
  );
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(page.getByRole('textbox', { name: 'Information requested' })).toHaveCount(0);
  await expect(page.getByText('In progress', { exact: true })).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: info.outputPath('record-action-layout.png'), fullPage: true });
});
