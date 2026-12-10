import { expect, test } from '@playwright/test';

const MOCK_API_BASE = 'http://127.0.0.1:4010';

async function setScenario(mode: string, resetState = true) {
  await fetch(`${MOCK_API_BASE}/__mock/scenario`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode, delayMs: 0, resetState }),
  });
}

test.describe('Phase 8A Section 2 — Client-Side Concurrency & Race Protections', () => {
  test.setTimeout(90_000);

  test.beforeEach(async () => {
    await setScenario('default', true);
  });

  test('refreshing /order/confirmation and /payment/result never re-submits POST /orders or POST /payments/initiate', async ({
    page,
  }) => {
    let postOrders = 0;
    let postInitiate = 0;
    page.on('request', (req) => {
      if (req.method() === 'POST' && req.url().endsWith('/api/proxy/orders')) postOrders += 1;
      if (req.method() === 'POST' && req.url().includes('/payments/initiate')) postInitiate += 1;
    });

    await page.goto('/products/emerald-cotton-panjabi');
    await page.getByTestId('pdp-add-to-cart').click();
    await expect(page.getByTestId('mini-cart-drawer')).toBeVisible({ timeout: 10_000 });
    await page.goto('/checkout');
    await expect(page.getByTestId('checkout-page')).toBeVisible({ timeout: 15_000 });

    await page.getByLabel(/full name/i).fill('Nadia Karim');
    await page.getByLabel(/mobile number/i).fill('01712345678');
    await page.getByLabel(/full street address/i).fill('House 22, Road 9, Dhanmondi');
    await page.getByLabel(/district/i).fill('Dhaka');
    await page.getByLabel(/area/i).fill('Dhanmondi');
    await page.getByTestId('checkout-save-details-btn').click();
    await page.getByTestId('place-order-btn').click();

    await expect(page).toHaveURL(/\/order\/confirmation/, { timeout: 15_000 });
    expect(postOrders).toBe(1);

    // Reload confirmation page -> zero extra POSTs
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(postOrders).toBe(1);
    expect(postInitiate).toBe(0);

    // Visit & reload /payment/result -> zero POSTs
    await page.goto('/payment/result?orderId=ord-live-1&status=success');
    await page.reload();
    expect(postOrders).toBe(1);
    expect(postInitiate).toBe(0);
  });

  test('two tabs placing the same checkout session: Tab 1 succeeds, Tab 2 gets clear 409 error and no duplicate order', async ({
    browser,
  }) => {
    const context = await browser.newContext();
    const tab1 = await context.newPage();

    await tab1.goto('/products/emerald-cotton-panjabi');
    await tab1.getByTestId('pdp-add-to-cart').click();
    await expect(tab1.getByTestId('mini-cart-drawer')).toBeVisible({ timeout: 10_000 });
    await tab1.goto('/checkout');
    await expect(tab1.getByTestId('checkout-page')).toBeVisible({ timeout: 15_000 });

    // Open Tab 2 on the same checkout URL (shares same guest cookies & active checkout session)
    const tab2 = await context.newPage();
    await tab2.goto('/checkout');
    await expect(tab2.getByTestId('checkout-page')).toBeVisible({ timeout: 15_000 });

    // Fill details & place order in Tab 1
    await tab1.getByLabel(/full name/i).fill('Nadia Karim');
    await tab1.getByLabel(/mobile number/i).fill('01712345678');
    await tab1.getByLabel(/full street address/i).fill('House 22, Road 9, Dhanmondi');
    await tab1.getByLabel(/district/i).fill('Dhaka');
    await tab1.getByLabel(/area/i).fill('Dhanmondi');
    await tab1.getByTestId('checkout-save-details-btn').click();
    await tab1.getByTestId('place-order-btn').click();
    await expect(tab1).toHaveURL(/\/order\/confirmation/, { timeout: 15_000 });

    // Now Tab 2 attempts to place the same already-converted session -> 409 error banner
    await tab2.getByLabel(/full name/i).fill('Nadia Karim');
    await tab2.getByLabel(/mobile number/i).fill('01712345678');
    await tab2.getByLabel(/full street address/i).fill('House 22, Road 9, Dhanmondi');
    await tab2.getByLabel(/district/i).fill('Dhaka');
    await tab2.getByLabel(/area/i).fill('Dhanmondi');
    await tab2.getByTestId('place-order-btn').click();

    await expect(tab2.getByTestId('checkout-error-banner')).toContainText(/already been converted/i, {
      timeout: 10_000,
    });
    await expect(tab2).toHaveURL(/\/checkout/);
    await context.close();
  });
});
