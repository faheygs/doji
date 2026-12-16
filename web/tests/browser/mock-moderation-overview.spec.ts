import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.beforeEach(async ({ page }) => {
  await page.route('**/*', (route) => {
    const request = route.request();
    if (new URL(request.url()).origin === 'http://127.0.0.1:4310' && request.method() === 'GET')
      return route.continue();
    throw new Error('Unexpected request: ' + request.url());
  });
  await page.goto('http://127.0.0.1:4310/workspace-preview.html#/moderation');
});

test('welcome summarizes scoped work without duplicating record triage', async ({ page }, info) => {
  await expect(page.getByRole('heading', { name: 'Good to see you, Gavin.' })).toBeVisible();
  const welcome = page.getByRole('region', { name: 'Moderation welcome' });
  await expect(welcome).toHaveText('Good to see you, Gavin.');
  await expect(welcome.locator('svg')).toHaveCount(0);
  const attention = page.getByRole('region', { name: 'Unassigned and time-sensitive' });
  await expect(page.getByRole('grid')).toHaveCount(0);
  await expect(attention.getByRole('link', { name: 'RPT-1041' })).toBeVisible();
  await expect(attention.getByRole('combobox')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Priorities' })).toHaveCount(0);
  await expect(page.getByText('Intimate image removal request')).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'My work', exact: true })).toContainText(
    '1 open review',
  );
  await expect(page.getByRole('region', { name: 'Reports', exact: true })).toContainText(
    '1 open review',
  );
  await expect(page.getByRole('region', { name: 'Reports', exact: true })).toContainText(
    '1 past internal target',
  );
  await expect(page.getByRole('region', { name: 'Submitted Dojis', exact: true })).toContainText(
    '1 open review',
  );
  await expect(page.getByText('1 open removal request.')).toBeVisible();
  for (const [label, destination, nav, ids] of [
    ['Open my work', '/my-work', 'My work', ['SAFE-1042', 'DJ-237']],
    ['View reports', '/reports', 'Reports', ['RPT-1041', 'RPT-1038']],
    ['View submitted Dojis', '/submitted-dojis', 'Submitted Dojis', ['DJ-238', 'DJ-237']],
    ['View removal requests', '/removal-requests', 'Removal requests', ['SAFE-1042']],
  ] as const) {
    await page.getByRole('link', { name: label, exact: true }).click();
    await expect(page).toHaveURL(
      'http://127.0.0.1:4310/workspace-preview.html#/moderation' + destination,
    );
    await expect(page.getByRole('link', { name: nav, exact: true })).toHaveAttribute(
      'aria-current',
      'page',
    );
    const table = page.getByRole('grid', { name: 'Work records' });
    await expect(table.getByRole('link')).toHaveCount(ids.length);
    for (const id of ids)
      await expect(table.getByRole('link', { name: id, exact: true })).toBeVisible();
    await page.getByRole('link', { name: 'Overview', exact: true }).click();
  }
  expect(
    (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()).violations,
  ).toEqual([]);
  await page.screenshot({
    path: info.outputPath('moderation-overview.png'),
    fullPage: true,
    animations: 'disabled',
  });
  await page.getByRole('button', { name: 'Mock preview' }).click();
  await page.getByRole('menuitem', { name: 'Preview as Moderation reviewer' }).click();
  await expect(page.getByRole('heading', { name: 'Good to see you, Jordan.' })).toBeVisible();
  await expect(page.getByText('No open reviews assigned to you.')).toBeVisible();
  await expect(page.getByText('2 reviews still waiting for an owner.')).toBeVisible();
  await page.setViewportSize({ width: 1000, height: 800 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('gradient drifts without moving text and respects accessibility preferences', async ({
  page,
}) => {
  const greeting = page.getByRole('heading', { name: 'Good to see you, Gavin.' });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(greeting).toHaveCSS('animation-name', 'doji-gradient-drift');
  await expect(greeting).toHaveCSS('animation-duration', '12s');
  await expect(greeting).toHaveCSS('background-size', '200% 100%');
  await expect(greeting).toHaveCSS('animation-direction', 'normal');
  await expect(greeting).toHaveCSS('animation-timing-function', 'linear');
  const frames = await greeting.evaluate((el) =>
    (el.getAnimations()[0]!.effect as KeyframeEffect)
      .getKeyframes()
      .map((frame) => [frame.backgroundPositionX, frame.backgroundPositionY]),
  );
  expect(frames).toEqual([
    ['100%', '50%'],
    ['0%', '50%'],
  ]);
  await expect
    .poll(() =>
      page
        .locator('.doji-page-enter')
        .evaluate(
          (el) =>
            el.getAnimations().filter((animation) => animation.playState === 'running').length,
        ),
    )
    .toBe(0);
  const bounds = await greeting.boundingBox();
  const position = await greeting.evaluate((el) => getComputedStyle(el).backgroundPosition);
  await expect
    .poll(() => greeting.evaluate((el) => getComputedStyle(el).backgroundPosition))
    .not.toBe(position);
  expect(await greeting.boundingBox()).toEqual(bounds);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(greeting).toHaveCSS('animation-name', 'none');
  await page.emulateMedia({ reducedMotion: 'no-preference', forcedColors: 'active' });
  await expect(greeting).toHaveCSS('animation-name', 'none');
  await expect(greeting).toHaveCSS('background-image', 'none');
});

test('record navigation preserves the selected page', async ({ page }) => {
  await page.getByRole('link', { name: 'View reports', exact: true }).click();
  await page.getByRole('link', { name: 'RPT-1041', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Reports', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await page.getByRole('link', { name: 'Back', exact: true }).click();
  await expect(page).toHaveURL(/#\/moderation\/reports$/);
  await expect(page.getByRole('grid').getByRole('link')).toHaveCount(2);
  await page.getByRole('link', { name: 'Overview', exact: true }).click();
  await page.getByRole('link', { name: 'Open next review', exact: true }).click();
  await expect(page).toHaveURL(/#\/moderation\/reports\/RPT-1041$/);
});

test('overview fits desktop viewports without page scrolling or clipped actions', async ({
  page,
}) => {
  for (const viewport of [
    { width: 1366, height: 768 },
    { width: 1440, height: 900 },
    { width: 1920, height: 1080 },
  ]) {
    await page.setViewportSize(viewport);
    const dimensions = await page.evaluate(() => ({
      height: document.documentElement.scrollHeight,
      width: document.documentElement.scrollWidth,
      viewportHeight: innerHeight,
      viewportWidth: innerWidth,
    }));
    expect(dimensions.height, JSON.stringify(viewport)).toBeLessThanOrEqual(
      dimensions.viewportHeight,
    );
    expect(dimensions.width).toBeLessThanOrEqual(dimensions.viewportWidth);
    const welcome = await page.getByRole('region', { name: 'Moderation welcome' }).boundingBox();
    const main = await page.getByRole('main').boundingBox();
    expect(welcome!.width).toBeGreaterThan(main!.width * 0.9);
    for (const name of [
      'Open my work',
      'View reports',
      'View submitted Dojis',
      'Open next review',
      'View removal requests',
    ]) {
      const bounds = await page.getByRole('link', { name, exact: true }).boundingBox();
      expect(bounds).not.toBeNull();
      expect(bounds!.y).toBeGreaterThanOrEqual(76);
      expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(viewport.height);
    }
  }
});
