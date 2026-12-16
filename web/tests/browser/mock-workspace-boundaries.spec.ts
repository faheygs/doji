import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.beforeEach(async ({ page }) => {
  await page.route('**/*', (route) => {
    const request = route.request();
    if (new URL(request.url()).origin === 'http://127.0.0.1:4310' && request.method() === 'GET')
      return route.continue();
    throw new Error('Unexpected request: ' + request.method() + ' ' + request.url());
  });
  await page.goto('http://127.0.0.1:4310/workspace-preview.html#/administration');
});

test('personality stays accessible, stationary and reduced-motion aware', async ({ page }) => {
  const welcome = page.locator('.doji-welcome');
  const spark = page.locator('.doji-welcome-spark');
  await expect(welcome).toHaveCSS('animation-duration', '0.24s');
  await expect(spark).toHaveCSS('animation-iteration-count', '1');
  await expect(spark).toHaveAttribute('aria-hidden', 'true');
  await expect(page.locator('.doji-page-enter')).toHaveCSS('opacity', '1');
  await expect(page.locator('.doji-sidebar .MuiDrawer-paper')).toHaveCSS(
    'transition-duration',
    '0.28s',
  );
  await expect(page.locator('.doji-workspace-header')).toHaveCSS(
    'transition-property',
    'box-shadow',
  );
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(welcome).toHaveCSS('animation-name', 'none');
  await expect(spark).toHaveCSS('animation-name', 'none');
  await expect(page.locator('.doji-page-enter')).toHaveCSS('animation-name', 'none');
  await expect(page.locator('.doji-sidebar .MuiDrawer-paper')).toHaveCSS(
    'transition-duration',
    '0s',
  );
  await expect(page.locator('.doji-workspace-header')).toHaveCSS('transition-duration', '0s');
  const action = page.getByRole('link', { name: 'Review access & groups' });
  await action.scrollIntoViewIfNeeded();
  const before = await action.boundingBox();
  await action.hover();
  expect(await action.boundingBox()).toEqual(before);
  await expect(action).toHaveCSS('transition-duration', '0s');
  await page.goto('http://127.0.0.1:4310/workspace-preview.html#/employee/settings');
  await page.getByRole('button', { name: 'Light', exact: true }).click();
  await page.getByRole('link', { name: 'Employee home', exact: true }).click();
  expect(
    (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze())
      .violations,
  ).toEqual([]);
  await page.setViewportSize({ width: 1000, height: 800 });
  await expect(welcome).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
});

test('navigation has one fixed toggle, a stable icon rail and a separate header launcher', async ({
  page,
}) => {
  const sidebar = page.locator('.doji-sidebar');
  const toggle = sidebar.getByRole('button', { name: 'Collapse navigation' });
  await expect(sidebar.getByRole('button')).toHaveCount(1);
  await expect(page.getByRole('banner').getByRole('button', { name: 'App launcher' })).toHaveText(
    'Apps',
  );
  const position = await toggle.boundingBox();
  const header = page.getByRole('banner');
  const headerPosition = await header.boundingBox();
  const brand = header.getByText('Doji', { exact: true });
  const brandPosition = await brand.boundingBox();
  expect(headerPosition?.x).toBe(0);
  expect(headerPosition?.width).toBe(page.viewportSize()!.width);
  expect(position!.y).toBeGreaterThan(page.viewportSize()!.height - 80);
  await expect(sidebar.locator('.MuiDrawer-paper')).toHaveCSS('top', '76px');
  const overview = sidebar.getByRole('link', { name: 'Overview', exact: true });
  const iconPosition = await overview.locator('svg').boundingBox();
  await toggle.click();
  await expect(sidebar.locator('.MuiDrawer-paper')).toHaveCSS('width', '76px');
  const expand = sidebar.getByRole('button', { name: 'Expand navigation' });
  expect(await expand.boundingBox()).toEqual(position);
  expect(await header.boundingBox()).toEqual(headerPosition);
  expect(await brand.boundingBox()).toEqual(brandPosition);
  await expect(brand).toBeVisible();
  expect(await overview.locator('svg').boundingBox()).toEqual(iconPosition);
  await expect(sidebar.getByRole('button')).toHaveCount(1);
  await expand.click();
  await expect(sidebar.locator('.MuiDrawer-paper')).toHaveCSS('width', '256px');
  await expect(toggle).toBeFocused();
  await page.setViewportSize({ width: 1000, height: 500 });
  await expect(toggle).toBeInViewport();
  await expect(brand).toBeInViewport();
});

test('administration and employee experience welcome the current person consistently', async ({
  page,
}, info) => {
  for (const portal of ['administration', 'employee']) {
    await page.goto('http://127.0.0.1:4310/workspace-preview.html#/' + portal);
    await expect(
      page.getByRole('heading', { level: 1, name: 'Good to see you, Gavin.' }),
    ).toBeVisible();
    expect(
      (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze())
        .violations,
    ).toEqual([]);
    await page.screenshot({ path: info.outputPath(portal + '-welcome.png'), fullPage: true });
  }
  await page.getByRole('button', { name: 'Mock preview' }).click();
  await page.getByRole('menuitem', { name: 'Preview as HR specialist' }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Good to see you, Alex.' }),
  ).toBeVisible();
});

test('portals open directly with one mock identity and an optional keyboard-accessible launcher', async ({
  page,
}, info) => {
  await page.goto('http://127.0.0.1:4310/workspace-preview.html#/');
  await expect(page.getByRole('heading', { name: 'Portal previews' })).toBeVisible();
  await expect(page).toHaveURL(/#\/$/);
  await expect(page.getByText('Your employee home', { exact: true })).toHaveCount(0);
  await page.getByRole('link', { name: /^HR / }).click();
  await expect(page).toHaveURL(/#\/hr$/);
  await expect(page.getByText('Switch workspace', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'App launcher', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Your apps' })).toBeVisible();
  await expect(page.getByRole('dialog', { name: 'Your apps' })).toHaveCSS('opacity', '1');
  expect(
    (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze())
      .violations,
  ).toEqual([]);
  await page.screenshot({ path: info.outputPath('app-launcher.png'), fullPage: true });
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'App launcher', exact: true })).toBeFocused();
  await page.getByRole('button', { name: 'Collapse navigation' }).click();
  await page.getByRole('button', { name: 'App launcher', exact: true }).click();
  await page
    .getByRole('dialog')
    .getByRole('link', { name: /^Administration / })
    .click();
  await expect(page.getByText('Administration overview', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Your account' }).click();
  await expect(page.getByRole('menu').getByText('Gavin Fahey', { exact: true })).toBeVisible();
  await expect(page.getByRole('menu').getByText('Switch workspace', { exact: true })).toHaveCount(
    0,
  );
  await page.keyboard.press('Escape');
  await expect(page.locator('input[type="password"]')).toHaveCount(0);
  await page.goto('http://127.0.0.1:4310/workspace-preview.html#/employee/security');
  await expect(page.getByRole('heading', { name: 'Security', exact: true })).toBeVisible();
  await page.reload();
  await expect(page).toHaveURL(/#\/employee\/security$/);
});

test('workspaces have independent navigation, overviews and scoped records', async ({
  page,
}, info) => {
  await expect(page.getByText('Administration overview', { exact: true })).toBeVisible();
  const nav = page.getByRole('navigation', { name: 'Workspace navigation' });
  await expect(nav.getByRole('link')).toHaveText([
    'Overview',
    'Platform health',
    'Access & groups',
  ]);
  await page.screenshot({
    path: info.outputPath('administration.png'),
    fullPage: true,
    animations: 'disabled',
  });
  for (const [name, id, record] of [
    ['HR', 'hr', 'HR-031'],
    ['Business', 'business', 'BIZ-086'],
    ['Moderation', 'moderation', 'SAFE-1042'],
  ]) {
    await page.getByRole('button', { name: 'App launcher', exact: true }).click();
    await page
      .getByRole('dialog')
      .getByRole('link', { name: new RegExp('^' + name + ' ') })
      .click();
    await expect(page).toHaveURL(new RegExp('#/' + id + '$'));
    await expect(page.getByRole('heading', { name: 'Good to see you, Gavin.' })).toBeVisible();
    await page.screenshot({ path: info.outputPath(id + '.png'), fullPage: true });
    const queue = id === 'moderation' ? 'my-work' : 'work';
    await nav
      .getByRole('link', { name: id === 'moderation' ? 'My work' : 'All records', exact: true })
      .click();
    const table = page.getByRole('grid', { name: 'Work records' });
    await expect(table.getByRole('link', { name: record!, exact: true })).toBeVisible();
    if (id !== 'hr') await expect(table).not.toContainText('HR-031');
    if (id !== 'business') await expect(table).not.toContainText('BIZ-086');
    await table.getByRole('link', { name: record!, exact: true }).click();
    await expect(page).toHaveURL(new RegExp('#/' + id + '/' + queue + '/' + record));
    await page
      .getByRole('link', { name: id === 'moderation' ? 'Back' : 'Back to records', exact: true })
      .click();
    await expect(page).toHaveURL(new RegExp('#/' + id + '/' + queue));
  }
  await page.getByRole('button', { name: 'App launcher', exact: true }).click();
  await page
    .getByRole('dialog')
    .getByRole('link', { name: /^Employee experience / })
    .click();
  await expect(nav.getByRole('link')).toHaveText([
    'Employee home',
    'Employee directory',
    'My profile',
    'Security',
    'Settings',
  ]);
  await expect(page.getByText('Your employee home', { exact: true })).toBeVisible();
  await expect(page.locator('#employee-app-launcher')).toHaveCount(0);
  await page.screenshot({ path: info.outputPath('employee.png'), fullPage: true });
  expect(
    (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze())
      .violations,
  ).toEqual([]);
  await page.goBack();
  await expect(page).toHaveURL(/#\/moderation\/my-work/);
  await page.reload();
  await expect(nav.getByRole('link', { name: 'Reports', exact: true })).toBeVisible();
});

test('role choices and direct routes cannot cross mock workspace boundaries', async ({ page }) => {
  await page.getByRole('button', { name: 'Mock preview' }).click();
  await page.getByRole('menuitem', { name: 'Preview as HR specialist' }).click();
  await page.getByRole('button', { name: 'App launcher', exact: true }).click();
  await expect(page.getByRole('dialog').getByRole('link')).toHaveCount(2);
  await expect(
    page.getByRole('dialog').getByRole('link', { name: /^Administration / }),
  ).toHaveCount(0);
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await page.goto('http://127.0.0.1:4310/workspace-preview.html#/administration/access');
  await expect(page.getByRole('heading', { name: 'Page unavailable' })).toBeVisible();
  await page.goto('http://127.0.0.1:4310/workspace-preview.html#/hr/work/BIZ-086');
  await expect(page.getByRole('heading', { name: 'Record unavailable' })).toBeVisible();
  await page.goto('http://127.0.0.1:4310/workspace-preview.html#/hr/health');
  await expect(page.getByRole('heading', { name: 'Page unavailable' })).toBeVisible();
});
