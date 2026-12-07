import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const MOCK_API_URL = 'http://127.0.0.1:4010';

test.describe('Storefront Shell E2E (Deterministic Mock API)', () => {
  test.beforeEach(async ({ request }) => {
    await request.post(`${MOCK_API_URL}/__mock/scenario`, {
      data: { mode: 'default', delayMs: 0 },
    });
  });

  test('desktop (1280px): mega-menu, announcement dismiss, theme toggle, and zero axe serious/critical issues', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');

    await expect(page.locator('header')).toBeVisible();
    await expect(page.locator('main#main-content')).toBeVisible();
    await expect(page.locator('footer')).toBeVisible();

    const announcementBar = page.getByTestId('announcement-bar');
    await expect(announcementBar).toBeVisible();
    await page.getByTestId('announcement-dismiss').click();
    await expect(announcementBar).toBeHidden();

    const menTrigger = page.getByTestId('mega-trigger-men');
    await expect(menTrigger).toBeVisible();
    await menTrigger.click();
    await expect(page.getByTestId('mega-menu-panel')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('mega-menu-panel')).toBeHidden();

    const html = page.locator('html');
    const beforeDark = await html.evaluate((el) => el.classList.contains('dark'));
    await page.getByTestId('theme-toggle').click();
    await expect(html).toHaveClass(beforeDark ? /^(?!.*\bdark\b).*$/ : /\bdark\b/);

    const axeResults = await new AxeBuilder({ page }).analyze();
    const blocking = axeResults.violations.filter(
      (v) => v.impact === 'serious' || v.impact === 'critical'
    );
    expect(blocking, JSON.stringify(blocking, null, 2)).toEqual([]);
  });

  test('tablet (768px): renders without horizontal overflow', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto('/');

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(hasOverflow).toBe(false);
  });

  test('mobile (360px): bottom nav visible, drawer opens & closes on Esc, zero axe serious/critical issues', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto('/');

    await expect(page.getByTestId('mobile-bottom-nav')).toBeVisible();

    const trigger = page.getByTestId('mobile-menu-trigger');
    await expect(trigger).toBeVisible();
    await trigger.click();

    const drawer = page.getByTestId('mobile-category-drawer');
    await expect(drawer).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(drawer).toBeHidden();

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(hasOverflow).toBe(false);

    const axeResults = await new AxeBuilder({ page }).analyze();
    const blocking = axeResults.violations.filter(
      (v) => v.impact === 'serious' || v.impact === 'critical'
    );
    expect(blocking, JSON.stringify(blocking, null, 2)).toEqual([]);
  });
});
