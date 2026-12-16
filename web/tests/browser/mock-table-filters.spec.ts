import { expect, test } from '@playwright/test';
const base = 'http://127.0.0.1:4310/workspace-preview.html#';
test.beforeEach(async ({ page }) => {
  await page.route('**/*', (route) => {
    const request = route.request();
    if (new URL(request.url()).origin === 'http://127.0.0.1:4310' && request.method() === 'GET')
      return route.continue();
    throw new Error('Unexpected request: ' + request.url());
  });
  await page.goto(base + '/moderation/reports');
});

test('native column filtering replaces all custom filter UI', async ({ page }) => {
  await expect(page.getByRole('textbox', { name: 'Search records' })).toHaveCount(0);
  await expect(page.getByText('Quick views', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Filters', exact: true })).toHaveCount(0);
  const title = page.locator('.MuiDataGrid-columnHeader[data-field="title"]');
  await title.focus();
  await title.press('Control+Enter');
  await page.getByRole('menuitem', { name: 'Filter', exact: true }).click();
  await page.getByRole('textbox', { name: 'Value', exact: true }).fill('unwanted');
  await expect(page.locator('.MuiDataGrid-row')).toHaveCount(1);
  await expect(page.getByRole('grid').getByRole('link')).toHaveText(['RPT-1041']);
  await page.getByRole('textbox', { name: 'Value', exact: true }).fill('nonexistent');
  await expect(page.getByText('No matching records', { exact: true })).toBeVisible();
  await page.getByRole('textbox', { name: 'Value', exact: true }).fill('');
  await expect(page.locator('.MuiDataGrid-row')).toHaveCount(2);
});

test('common presets replace filters, preserve sorting and do not resize the table', async ({
  page,
}) => {
  const toolbar = page.getByRole('toolbar', { name: 'Quick filters' });
  await expect(toolbar.getByText('Quick filters:', { exact: true })).toBeVisible();
  await expect(toolbar.getByRole('button')).toHaveText([
    'All',
    'Assigned to me',
    'Unassigned',
    'In progress',
    'Urgent',
  ]);
  await expect(toolbar.getByRole('button', { name: 'All', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  const title = page.locator('.MuiDataGrid-columnHeader[data-field="title"]');
  await title.click();
  const frame = page.locator('.MuiDataGrid-root');
  const height = (await frame.boundingBox())!.height;
  for (const [label, ids] of [
    ['Assigned to me', []],
    ['Unassigned', ['RPT-1041']],
    ['In progress', []],
    ['Urgent', []],
    ['All', ['RPT-1041', 'RPT-1038']],
  ] as const) {
    await toolbar.getByRole('button', { name: label, exact: true }).click();
    await expect(toolbar.locator('[aria-pressed="true"]')).toHaveText(label);
    await expect(page.getByRole('grid').getByRole('link')).toHaveCount(ids.length);
    expect((await page.getByRole('grid').getByRole('link').allTextContents()).sort()).toEqual(
      [...ids].sort(),
    );
    await expect(title).toHaveAttribute('aria-sort', 'ascending');
    expect((await frame.boundingBox())!.height).toBeCloseTo(height, 0);
  }
});

test('native column filters synchronize preset selection and keyboard control', async ({
  page,
}, info) => {
  const toolbar = page.getByRole('toolbar', { name: 'Quick filters' });
  await toolbar.getByRole('button', { name: 'In progress', exact: true }).click();
  const status = page.locator('.MuiDataGrid-columnHeader[data-field="status"]');
  await status.focus();
  await status.press('Control+Enter');
  await page.getByRole('menuitem', { name: 'Filter', exact: true }).click();
  const value = page.getByRole('textbox', { name: 'Value', exact: true });
  await expect(value).toHaveValue('In progress');
  await value.fill('Resolved');
  await expect(page.locator('.MuiDataGrid-row')).toHaveCount(1);
  await expect(toolbar.locator('[aria-pressed="true"]')).toHaveCount(0);
  await value.fill('In progress');
  await expect(toolbar.getByRole('button', { name: 'In progress', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.keyboard.press('Escape');
  await toolbar.getByRole('button', { name: 'All', exact: true }).focus();
  await page.keyboard.press('End');
  await expect(toolbar.getByRole('button', { name: 'Urgent', exact: true })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(toolbar.getByRole('button', { name: 'Urgent', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.screenshot({
    path: info.outputPath('common-filter-presets.png'),
    animations: 'disabled',
  });
});

test('presets stay within page scope and resolve the active mock employee', async ({ page }) => {
  await page.goto(base + '/moderation/reports');
  const toolbar = page.getByRole('toolbar', { name: 'Quick filters' });
  await toolbar.getByRole('button', { name: 'Assigned to me', exact: true }).click();
  await expect(page.getByRole('grid').getByRole('link')).toHaveCount(0);
  await toolbar.getByRole('button', { name: 'All', exact: true }).click();
  await expect(page.getByRole('grid').getByRole('link')).toHaveCount(2);
  await page.getByRole('button', { name: 'Mock preview' }).click();
  await page.getByRole('menuitem', { name: 'Preview as Moderation reviewer' }).click();
  await toolbar.getByRole('button', { name: 'Assigned to me', exact: true }).click();
  await expect(page.getByRole('grid').getByRole('link')).toHaveText(['RPT-1038']);
  await page.getByRole('link', { name: 'Submitted Dojis', exact: true }).click();
  await expect(toolbar.getByRole('button', { name: 'All', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await toolbar.getByRole('button', { name: 'Assigned to me', exact: true }).click();
  await expect(page.getByText('No matching records', { exact: true })).toBeVisible();
});
