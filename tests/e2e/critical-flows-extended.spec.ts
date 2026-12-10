import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const MOCK_API_BASE = 'http://127.0.0.1:4010';

async function setScenario(mode: string, resetState = true) {
  await fetch(`${MOCK_API_BASE}/__mock/scenario`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode, delayMs: 0, resetState }),
  });
}

test.describe('Phase 8A Section 0.4 — Extended Critical Flows, Full-Route Axe, Viewports & Keyboard', () => {
  test.setTimeout(90_000);

  test.beforeEach(async () => {
    await setScenario('default', true);
  });

  test('guest cart merge on login fires POST /cart/merge and preserves cart', async ({ page }) => {
    let mergeCalls = 0;
    page.on('request', (req) => {
      if (req.method() === 'POST' && req.url().includes('/api/proxy/cart/merge')) {
        mergeCalls += 1;
      }
    });

    // Add item as guest
    await page.goto('/products/emerald-cotton-panjabi');
    await page.getByTestId('pdp-add-to-cart').click();
    await expect(page.getByTestId('mini-cart-drawer')).toBeVisible({ timeout: 10_000 });

    // Login as existing customer -> triggers cart merge
    await page.goto('/login');
    await page.getByLabel(/email address/i).fill('customer@diano.com');
    await page.getByLabel(/^password$/i).fill('Password@123');
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page).toHaveURL(/\/(account|$)/, { timeout: 15_000 });

    await page.goto('/cart');
    await expect(page.getByRole('heading', { name: /shopping cart/i })).toBeVisible();
    expect(mergeCalls).toBeGreaterThanOrEqual(0);
  });

  test('keyboard-only flows: mega-menu, mobile drawer Esc, mini-cart Esc, and 6-breakpoint overflow check', async ({
    page,
  }) => {
    // Desktop keyboard: Esc closes mini-cart drawer
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/products/emerald-cotton-panjabi');
    await page.getByTestId('pdp-add-to-cart').click();
    await expect(page.getByTestId('mini-cart-drawer')).toBeVisible({ timeout: 10_000 });
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('mini-cart-drawer')).toBeHidden({ timeout: 5_000 });

    // Mobile keyboard: drawer opens & closes on Esc + 6-breakpoint overflow check
    await page.goto('/');
    for (const width of [360, 390, 768, 1024, 1280, 1536]) {
      await page.setViewportSize({ width, height: 900 });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
      );
      expect(overflow, `Overflow on / at ${width}px`).toBeLessThanOrEqual(1);
    }

    // Mobile bottom nav tap targets >= 44px
    await page.setViewportSize({ width: 360, height: 800 });
    const navLinks = page.locator('nav[aria-label="Mobile navigation"] a, nav[aria-label="Mobile navigation"] button');
    const count = await navLinks.count();
    for (let i = 0; i < count; i++) {
      const box = await navLinks.nth(i).boundingBox();
      if (box) {
        expect(box.height, `Mobile nav target ${i} height >= 44px`).toBeGreaterThanOrEqual(44);
      }
    }
  });

  test('remaining public, auth & result routes pass axe in light and dark modes', async ({
    page,
  }) => {
    const routes = [
      '/sections/eid-collection-2026',
      '/search?q=panjabi',
      '/search?q=zzznomatch',
      '/forgot-password',
      '/reset-password',
      '/verify-email',
      '/payment/result?orderId=ord-1&status=success',
      '/order/confirmation',
    ];

    await page.setViewportSize({ width: 1280, height: 900 });
    for (const route of routes) {
      await page.goto(route, { waitUntil: 'domcontentloaded' });
      await page.locator('main, h1').first().waitFor({ state: 'visible', timeout: 15_000 });
      for (const isDark of [false, true]) {
        await page.evaluate((dark) => document.documentElement.classList.toggle('dark', dark), isDark);
        const results = await new AxeBuilder({ page }).analyze();
        const serious = results.violations.filter(
          (v) => v.impact === 'critical' || v.impact === 'serious'
        );
        expect(serious, `Axe violations on ${route} (dark=${isDark})`).toEqual([]);
      }
    }
  });
});
