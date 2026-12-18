import { expect, test } from '@playwright/test';
const base = 'http://127.0.0.1:4310/workspace-preview.html#';
test.beforeEach(async ({ page }) => {
  await page.route('**/*', (route) => {
    const request = route.request();
    if (new URL(request.url()).origin === 'http://127.0.0.1:4310' && request.method() === 'GET')
      return route.continue();
    throw new Error('Unexpected request: ' + request.url());
  });
  await page.goto(base + '/moderation/work');
  await expect(page).toHaveURL(/#\/moderation\/my-work$/);
  await expect(page.getByRole('grid')).toBeVisible();
});

import AxeBuilder from '@axe-core/playwright';
test('quick-filter contents fit and headers are distinct without replacing native controls', async ({
  page,
}, info) => {
  for (const mode of ['Light', 'Dark']) {
    await page.goto(base + '/employee/settings');
    await page.getByRole('button', { name: mode, exact: true }).click();
    await page.goto(base + '/moderation/work');
    for (const fontSize of ['16px', '24px']) {
      await page.evaluate((size) => {
        document.documentElement.style.fontSize = size;
      }, fontSize);
      const toolbar = page.getByRole('toolbar', { name: 'Quick filters' });
      await expect(toolbar.getByText('Quick filters:', { exact: true })).toBeVisible();
      await expect
        .poll(() => toolbar.evaluate((element) => element.scrollHeight - element.clientHeight))
        .toBe(0);
      const colors = await page.evaluate(() => ({
        toolbar: getComputedStyle(document.querySelector('[role="toolbar"]')!).backgroundColor,
        header: getComputedStyle(document.querySelector('.MuiDataGrid-columnHeaders')!)
          .backgroundColor,
        body: getComputedStyle(document.querySelector('.MuiDataGrid-root')!).backgroundColor,
      }));
      expect(new Set(Object.values(colors)).size).toBe(3);
    }
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '';
    });
    await page.screenshot({
      path: info.outputPath(mode + '-table-surfaces.png'),
      animations: 'disabled',
    });
  }
});

test('all mock tables fill the viewport with equal columns in both themes', async ({
  page,
}, info) => {
  test.setTimeout(120_000);
  for (const theme of ['Light', 'Dark']) {
    let tableHeight: number | undefined;
    await page.goto(base + '/employee/settings');
    await page.getByRole('button', { name: theme, exact: true }).click();
    for (const path of [
      '/moderation/removal-requests',
      '/moderation/my-work',
      '/moderation/reports',
      '/moderation/submitted-dojis',
      '/business/work',
      '/hr/work',
      '/hr/directory',
      '/employee/directory',
      '/hr/onboarding',
      '/administration/health',
    ]) {
      await page.goto(base + path);
      const grid = page.getByRole('grid');
      await expect(grid).toBeVisible();
      const frame = page.locator('.MuiDataGrid-root');
      await expect
        .poll(async () =>
          Math.abs(
            (await frame.boundingBox())!.y +
              (await frame.boundingBox())!.height -
              (page.viewportSize()!.height - 16),
          ),
        )
        .toBeLessThan(2);
      const bounds = (await frame.boundingBox())!;
      tableHeight ??= bounds.height;
      expect(bounds.height).toBeCloseTo(tableHeight, 0);
      const widths = await grid
        .locator('.MuiDataGrid-columnHeader:not([data-field="__check__"])')
        .evaluateAll((nodes) => nodes.map((n) => n.getBoundingClientRect().width));
      expect(Math.max(...widths) - Math.min(...widths)).toBeLessThan(2);
      expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight)).toBe(
        true,
      );
      await expect(grid.getByRole('checkbox')).toHaveCount(0);
      await expect(page.getByRole('combobox', { name: 'Rows per page:' })).toHaveText('20');
      await expect(page.getByRole('button', { name: 'Filters', exact: true })).toHaveCount(0);
      // Routing can leave the pointer over a new grid menu while its tooltip fades in.
      // Scan the settled page here; tooltips have a separate explicit hover check below.
      await page.mouse.move(0, 0);
      await expect(page.getByRole('tooltip')).toHaveCount(0);
      expect(
        (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze())
          .violations,
      ).toEqual([]);
      await page.screenshot({
        path: info.outputPath(theme + path.replaceAll('/', '-') + '.png'),
        animations: 'disabled',
      });
    }
  }
});

test('native grid menu tooltip has readable contrast after its entrance transition', async ({
  page,
}) => {
  for (const theme of ['Light', 'Dark']) {
    await page.goto(base + '/employee/settings');
    await page.getByRole('button', { name: theme, exact: true }).click();
    await page.goto(base + '/moderation/my-work');
    const header = page.getByRole('columnheader').first();
    await header.hover();
    await header.getByRole('button', { name: 'Record ID column menu', exact: true }).hover();
    const tooltip = page.getByRole('tooltip', { name: 'Menu', exact: true });
    await expect(tooltip).toBeVisible();
    await expect
      .poll(() =>
        tooltip.evaluate((element) =>
          element
            .getAnimations({ subtree: true })
            .every((animation) => animation.playState === 'finished'),
        ),
      )
      .toBe(true);
    expect(
      (await new AxeBuilder({ page }).include('[role="tooltip"]').analyze()).violations,
    ).toEqual([]);
    await page.mouse.move(0, 0);
    await expect(tooltip).toHaveCount(0);
  }
});
test('native footer pages rows without custom pagination state', async ({ page }) => {
  await page.goto(base + '/hr/directory');
  await expect(page.getByRole('combobox', { name: 'Rows per page:' })).toHaveText('20');
  await expect(page.locator('.MuiDataGrid-row')).toHaveCount(6);
  await page.getByRole('combobox', { name: 'Rows per page:' }).click();
  await expect(page.getByRole('option')).toHaveText(['5', '10', '20']);
  await page.getByRole('option', { name: '5', exact: true }).click();
  await expect(page.locator('.MuiDataGrid-row')).toHaveCount(5);
  await page.getByRole('button', { name: 'Go to next page' }).click();
  await expect(page.locator('.MuiDataGrid-row')).toHaveCount(1);
  await page.getByRole('combobox', { name: 'Rows per page:' }).click();
  await expect(page.getByRole('option')).toHaveText(['5', '10', '20']);
  await page.getByRole('option', { name: '10', exact: true }).click();
  await expect(page.locator('.MuiDataGrid-row')).toHaveCount(6);
  await page.getByRole('combobox', { name: 'Rows per page:' }).click();
  await page.getByRole('option', { name: '20', exact: true }).click();
  await expect(page.getByRole('combobox', { name: 'Rows per page:' })).toHaveText('20');
  await expect(page.locator('.MuiDataGrid-row')).toHaveCount(6);
  await expect(page).toHaveURL(/#\/hr\/directory$/);
});

test('table bounds stay fixed on smaller desktops and after changing page size', async ({
  page,
}) => {
  for (const viewport of [
    { width: 1366, height: 768 },
    { width: 1920, height: 1080 },
  ]) {
    await page.setViewportSize(viewport);
    let height: number | undefined;
    for (const route of [
      '/moderation/work',
      '/hr/directory',
      '/hr/onboarding',
      '/administration/health',
    ]) {
      await page.goto(base + route);
      const frame = page.locator('.MuiDataGrid-root');
      await expect
        .poll(async () => {
          const box = (await frame.boundingBox())!;
          return Math.abs(box.y + box.height - (viewport.height - 16));
        })
        .toBeLessThan(2);
      const bounds = (await frame.boundingBox())!;
      height ??= bounds.height;
      expect(bounds.height).toBeCloseTo(height, 0);
      await page.getByRole('combobox', { name: 'Rows per page:' }).click();
      await page.getByRole('option', { name: '10', exact: true }).click();
      expect((await frame.boundingBox())!.height).toBeCloseTo(height, 0);
      expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight)).toBe(
        true,
      );
    }
  }
});
