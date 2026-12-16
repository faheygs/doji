import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

for (const mode of ['Dark', 'Light']) {
  test(`${mode} floating menus have distinct edges and retain keyboard behavior`, async ({
    page,
  }, info) => {
    await page.route('**/*', (route) => {
      const request = route.request();
      if (new URL(request.url()).origin === 'http://127.0.0.1:4310' && request.method() === 'GET')
        return route.continue();
      throw new Error('Unexpected request: ' + request.url());
    });
    await page.goto('http://127.0.0.1:4310/workspace-preview.html#/employee/settings');
    await page.getByRole('button', { name: mode, exact: true }).click();
    const background = mode === 'Dark' ? 'rgb(48, 43, 59)' : 'rgb(255, 255, 255)';
    const border = mode === 'Dark' ? 'rgb(148, 134, 170)' : 'rgb(135, 122, 152)';
    for (const name of ['App launcher', 'Your account', 'Mock preview']) {
      const trigger = page.getByRole('button', { name, exact: true });
      await trigger.click();
      const surface = page.locator('.MuiPopover-paper');
      await expect(surface).toHaveCSS('opacity', '1');
      await expect(surface).toHaveCSS('background-color', background);
      await expect(surface).toHaveCSS('border-top-color', border);
      await expect(surface).toHaveCSS('border-top-width', '1px');
      await expect(surface).not.toHaveCSS('box-shadow', 'none');
      expect(
        (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()).violations,
      ).toEqual([]);
      if (name === 'App launcher')
        await page.screenshot({
          path: info.outputPath(mode + '-menu.png'),
          animations: 'disabled',
        });
      await page.keyboard.press('Escape');
      await expect(trigger).toBeFocused();
    }
    await page.goto('http://127.0.0.1:4310/workspace-preview.html#/administration/access');
    await page.getByRole('combobox', { name: 'Employee', exact: true }).click();
    await expect(page.getByRole('listbox')).toBeVisible();
    await expect(page.locator('.MuiMenu-paper')).toHaveCSS('background-color', background);
    await expect(page.locator('.MuiMenu-paper')).toHaveCSS('border-top-color', border);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('combobox', { name: 'Employee', exact: true })).toBeFocused();
  });
}
