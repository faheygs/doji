import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

for (const reducedMotion of ['reduce', 'no-preference'] as const) {
  test(`workspace controls preserve states and keyboard behavior (${reducedMotion})`, async ({
    page,
  }, info) => {
    const external: string[] = [];
    await page.route('**/*', (route) => {
      const request = route.request();
      if (new URL(request.url()).origin === 'http://127.0.0.1:4310' && request.method() === 'GET')
        return route.continue();
      external.push(request.method() + ' ' + new URL(request.url()).pathname);
      return route.abort();
    });
    await page.emulateMedia({ reducedMotion });
    await page.setViewportSize({ width: 1366, height: 900 });
    await page.goto('http://127.0.0.1:4310/announcements');
    const primary = page.getByRole('link', { name: 'New announcement' });
    const before = await primary.boundingBox();
    await primary.hover();
    expect(await primary.boundingBox()).toEqual(before);
    await primary.focus();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Shift+Tab');
    await expect(primary).toBeFocused();
    await expect(primary).toHaveCSS('outline-style', 'solid');
    await expect(primary).toHaveCSS('outline-width', '3px');
    if (reducedMotion === 'reduce') await expect(primary).toHaveCSS('transition-duration', '0s');
    const region = page.getByRole('region', { name: 'announcements', exact: true });
    const empty = await region.boundingBox();
    const state = page.getByRole('combobox', { name: 'Preview table state' });
    await state.click();
    await page.getByRole('option', { name: 'Loading', exact: true }).click();
    await expect(page.getByRole('progressbar')).toBeVisible();
    expect((await region.boundingBox())?.height).toBe(empty?.height);
    await state.click();
    await page.getByRole('option', { name: 'Error', exact: true }).click();
    const retry = page.getByRole('button', { name: 'Reset preview' });
    await expect(retry).toHaveClass(/MuiButton-outlined/);
    await retry.click();
    await expect(page.getByText('No sample announcements.', { exact: false })).toBeVisible();
    expect(
      (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze())
        .violations,
    ).toEqual([]);
    await page.screenshot({ path: info.outputPath('workspace-foundations.png'), fullPage: true });
    expect(external).toEqual([]);
  });
}
