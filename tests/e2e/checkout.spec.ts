import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const MOCK_API_BASE = 'http://127.0.0.1:4010';

async function setScenario(mode: string, resetState = true) {
  await fetch(`${MOCK_API_BASE}/__mock/scenario`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode, delayMs: 0, resetState }),
  });
}

test.describe('Section 4 — Checkout E2E (COD, Coupons, Shipping, Double-Submit, Errors, A11y)', () => {
  test.beforeEach(async () => {
    await setScenario('default', true);
  });

  test('guest COD happy path: delivery charge updates total from server, coupon invalid/valid, double-click sends 1 POST', async ({
    page,
  }) => {
    let orderPosts = 0;
    page.on('request', (req) => {
      if (req.method() === 'POST' && req.url().endsWith('/api/proxy/orders')) {
        orderPosts += 1;
      }
    });

    // Add item to cart first
    await page.goto('/products/emerald-cotton-panjabi');
    await page.getByTestId('pdp-add-to-cart').click();
    await expect(page.getByTestId('mini-cart-drawer')).toBeVisible({ timeout: 10000 });
    await page.getByTestId('mini-cart-drawer').getByRole('link', { name: /^checkout$/i }).click();
    await expect(page).toHaveURL(/\/checkout$/, { timeout: 15000 });
    await expect(page.getByTestId('checkout-page')).toBeVisible({ timeout: 15000 });

    // Fill guest delivery details
    await page.getByLabel(/full name/i).fill('Nadia Karim');
    await page.getByLabel(/mobile number/i).fill('01712345678');
    await page.getByLabel(/full street address/i).fill('House 22, Road 9, Dhanmondi');
    await page.getByLabel(/district/i).fill('Dhaka');
    await page.getByLabel(/area/i).fill('Dhanmondi');
    await page.getByTestId('checkout-save-details-btn').click();

    // Select Express delivery (৳150) -> verify server updates grand total (1850 + 150 = 2000)
    await page.getByTestId('delivery-option-INSIDE_DHAKA_EXP').click();
    await expect(page.getByTestId('summary-shipping')).toContainText('150.00');
    await expect(page.getByTestId('summary-grand-total')).toContainText('2,000.00');

    // Invalid coupon -> error
    await page.getByTestId('coupon-input').fill('EXPIRED');
    await page.getByTestId('apply-coupon-btn').click();
    await expect(page.getByTestId('coupon-error')).toContainText(/expired/i);

    // Valid coupon SAVE10 -> 10% off 1850 = 185 -> grand total 1815.00
    await page.getByTestId('coupon-input').fill('SAVE10');
    await page.getByTestId('apply-coupon-btn').click();
    await expect(page.getByTestId('applied-coupon-pill')).toContainText('SAVE10');
    await expect(page.getByTestId('summary-grand-total')).toContainText('1,815.00');

    // Double-click Place Order in same tick -> synchronous lock ensures only ONE POST /orders
    const placeBtn = page.getByTestId('place-order-btn');
    await placeBtn.evaluate((el) => {
      (el as HTMLButtonElement).click();
      (el as HTMLButtonElement).click();
    });
    await expect(page).toHaveURL(/\/order\/confirmation/, { timeout: 10000 });
    expect(orderPosts).toBe(1);
  });

  test('409 stock conflict & 422 field error handling, plus responsive 360/768/1280 & axe light/dark', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await page.goto('/products/emerald-cotton-panjabi');
    await page.getByTestId('pdp-add-to-cart').click();
    await expect(page.getByTestId('mini-cart-drawer')).toBeVisible({ timeout: 10000 });
    await page.getByTestId('mini-cart-drawer').getByRole('link', { name: /^checkout$/i }).click();
    await expect(page.getByTestId('checkout-page')).toBeVisible({ timeout: 15000 });

    await page.getByLabel(/full name/i).fill('Nadia Karim');
    await page.getByLabel(/mobile number/i).fill('01712345678');
    await page.getByLabel(/full street address/i).fill('House 22, Road 9, Dhanmondi');
    await page.getByLabel(/district/i).fill('Dhaka');
    await page.getByLabel(/area/i).fill('Dhanmondi');

    // 409 stock conflict
    await setScenario('order-stock-conflict', false);
    await page.getByTestId('place-order-btn').click();
    await expect(page.getByTestId('checkout-error-banner')).toContainText(/out of stock/i);
    await expect(page.getByRole('link', { name: /review cart/i })).toBeVisible();

    // 422 field error
    await setScenario('order-validation-error', false);
    await page.getByTestId('place-order-btn').click();
    await expect(page.getByText(/unsupported characters/i)).toBeVisible();

    // Responsive 360/768/1280 no horizontal overflow + axe light/dark
    for (const width of [360, 768, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth
      );
      expect(overflow, `No overflow on /checkout at ${width}px`).toBe(false);
    }

    const axeLight = await new AxeBuilder({ page }).analyze();
    expect(
      axeLight.violations.filter((v) => ['serious', 'critical'].includes(v.impact ?? ''))
    ).toEqual([]);

    await page.evaluate(() => {
      document.documentElement.classList.remove('light');
      document.documentElement.classList.add('dark');
    });
    await page.waitForTimeout(250);
    const axeDark = await new AxeBuilder({ page }).analyze();
    expect(
      axeDark.violations.filter((v) => ['serious', 'critical'].includes(v.impact ?? ''))
    ).toEqual([]);

    expect(consoleErrors.filter((e) => !e.includes('409') && !e.includes('422'))).toEqual([]);
  });
});
