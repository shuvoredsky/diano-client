import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.describe('Production Build Smoke (next start, ISR active, no cache bypass)', () => {
  test('home renders against production build with hero LCP priority, zero console errors, and zero serious/critical axe issues', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');

    await expect(page.locator('header')).toBeVisible();
    await expect(page.locator('main#main-content')).toBeVisible();
    await expect(page.locator('footer')).toBeVisible();

    const hero = page.getByTestId('home-hero');
    await expect(hero).toBeVisible();
    await expect(hero.locator('img').first()).toHaveAttribute('fetchpriority', 'high');

    const axeResults = await new AxeBuilder({ page }).analyze();
    const blocking = axeResults.violations.filter(
      (v) => v.impact === 'serious' || v.impact === 'critical'
    );
    expect(blocking, JSON.stringify(blocking, null, 2)).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });
});
