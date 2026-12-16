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

test('native header sorting and menus work without replacement controls', async ({ page }) => {
  const title = page.locator('.MuiDataGrid-columnHeader[data-field="title"]');
  await expect(page.locator('.MuiTableSortLabel-root')).toHaveCount(0);
  await title.click();
  await expect(title).toHaveAttribute('aria-sort', 'ascending');
  const values = await page.locator('.MuiDataGrid-cell[data-field="title"]').allTextContents();
  expect(values).toEqual([...values].sort((a, b) => a.localeCompare(b)));
  await title.click();
  await expect(title).toHaveAttribute('aria-sort', 'descending');
  await title.click();
  await expect(title).toHaveAttribute('aria-sort', 'none');
  await title.focus();
  await title.press('Control+Enter');
  const menu = page.getByRole('menu');
  await expect(menu.getByRole('menuitem', { name: 'Filter', exact: true })).toBeVisible();
  await expect(menu.getByRole('menuitem', { name: 'Hide column', exact: true })).toBeVisible();
  await expect(menu.getByRole('menuitem', { name: 'Manage columns', exact: true })).toBeVisible();
  await menu.getByRole('menuitem', { name: 'Hide column', exact: true }).click();
  await expect(title).toHaveCount(0);
});
test('native resize remains available without row selection', async ({ page }) => {
  const title = page.locator('.MuiDataGrid-columnHeader[data-field="title"]');
  const before = (await title.boundingBox())!.width;
  const grip = (await title.locator('.MuiDataGrid-columnSeparator--resizable').boundingBox())!;
  await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2);
  await page.mouse.down();
  await page.mouse.move(grip.x + grip.width / 2 + 70, grip.y + grip.height / 2, { steps: 10 });
  await page.mouse.up();
  await expect.poll(async () => (await title.boundingBox())!.width).toBeGreaterThan(before + 50);
  // MUI suppresses clicks for 100ms after resize to prevent accidental row activation.
  await page.waitForTimeout(150);
  await expect(page.getByRole('checkbox')).toHaveCount(0);
  const cell = page.locator('.MuiDataGrid-cell[data-field="title"]').first();
  await cell.click();
  await expect(page).toHaveURL(/#\/moderation\/reports$/);
  await expect(page.locator('.MuiDataGrid-row[aria-selected="true"]')).toHaveCount(0);
  await cell.press('Shift+Space');
  await cell.press('Control+a');
  await expect(page.locator('.MuiDataGrid-row[aria-selected="true"]')).toHaveCount(0);
});
test('record identifiers retain accessible navigation', async ({ page }) => {
  await page.getByRole('link', { name: 'RPT-1041', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Repeated unwanted contact' }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Back', exact: true }).click();
  await expect(page.getByRole('grid')).toBeVisible();
});

test('queue columns use native visibility with type retained on every record', async ({
  page,
}, info) => {
  const nav = page.getByRole('navigation', { name: 'Workspace navigation' });
  await expect(nav.getByRole('link', { name: 'All records', exact: true })).toHaveCount(0);
  await expect(page.getByRole('columnheader', { name: 'Type', exact: true })).toHaveCount(0);
  const title = page.locator('.MuiDataGrid-columnHeader[data-field="title"]');
  await title.focus();
  await title.press('Control+Enter');
  await page.getByRole('menuitem', { name: 'Manage columns', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Type', exact: true }).check();
  await page.getByRole('checkbox', { name: 'Summary', exact: true }).check();
  await page.keyboard.press('Escape');
  await expect(page.locator('.MuiDataGrid-cell[data-field="type"]')).toHaveText([
    'Report',
    'Report',
  ]);
  await expect(page.getByRole('columnheader', { name: 'Summary', exact: true })).toBeVisible();
  await nav.getByRole('link', { name: 'My work', exact: true }).click();
  await expect(page.getByRole('grid').getByRole('link')).toHaveText(['SAFE-1042', 'DJ-237']);
  await expect(page.locator('.MuiDataGrid-cell[data-field="type"]')).toHaveText([
    'Removal request',
    'Submitted Doji',
  ]);
  await expect(page.getByRole('columnheader', { name: 'Owner', exact: true })).toHaveCount(0);
  await expect(page.getByRole('columnheader', { name: 'Summary', exact: true })).toHaveCount(0);
  await expect(page.getByRole('toolbar').getByRole('button')).toHaveText([
    'All',
    'In progress',
    'Urgent',
  ]);
  await page.screenshot({ path: info.outputPath('my-work-types.png'), animations: 'disabled' });
  await nav.getByRole('link', { name: 'Removal requests', exact: true }).click();
  await expect(page.getByRole('grid').getByRole('link')).toHaveText(['SAFE-1042']);
  await page.getByRole('link', { name: 'SAFE-1042', exact: true }).click();
  await expect(page).toHaveURL(/#\/moderation\/removal-requests\/SAFE-1042$/);
  await expect(nav.getByRole('link', { name: 'Removal requests', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  );
});

test('old moderation links resolve to the personal queue or the exact typed record', async ({
  page,
}) => {
  await page.goto(base + '/moderation/work');
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto(base + '/moderation/work');
  await expect(page).toHaveURL(/#\/moderation\/my-work$/);
  await page.goto(base + '/moderation/work/SAFE-1042');
  await expect(page).toHaveURL(/#\/moderation\/removal-requests\/SAFE-1042$/);
  await page.goto(base + '/moderation/reports/SAFE-1042');
  await expect(page.getByRole('heading', { name: 'Record unavailable' })).toBeVisible();
});
