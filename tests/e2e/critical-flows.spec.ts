import { expect, test } from '@playwright/test';

const MOCK_API_BASE = 'http://127.0.0.1:4010';

async function setScenario(mode: string, resetState = true) {
  await fetch(`${MOCK_API_BASE}/__mock/scenario`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode, delayMs: 0, resetState }),
  });
}

test.describe('Section 9 — Critical E2E Customer Flows', () => {
  test.beforeEach(async () => {
    await setScenario('default', true);
  });

  test.afterAll(async () => {
    await setScenario('default', true);
  });

  test('end-to-end guest journey: Home -> Category -> PDP -> Cart -> COD Checkout -> Confirmation -> Track Order', async ({
    page,
  }) => {
    test.setTimeout(90_000);

    // 1. Home
    await page.goto('/');
    await expect(page.locator('main')).toBeVisible();

    // 2. Category
    await page.goto('/categories/men');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    // 3. PDP + Add to Cart
    await page.goto('/products/emerald-cotton-panjabi');
    await page.getByTestId('pdp-add-to-cart').click();
    await expect(page.getByTestId('mini-cart-drawer')).toBeVisible({ timeout: 10_000 });

    // 4. Cart page
    await page.goto('/cart');
    await expect(page.getByRole('heading', { name: /shopping cart/i })).toBeVisible();

    // 5. Checkout (Guest COD)
    await page.goto('/checkout');
    await expect(page.getByTestId('checkout-page')).toBeVisible({ timeout: 15_000 });

    await page.getByLabel(/full name/i).fill('Nadia Karim');
    await page.getByLabel(/mobile number/i).fill('01712345678');
    await page.getByLabel(/full street address/i).fill('House 22, Road 9, Dhanmondi');
    await page.getByLabel(/district/i).fill('Dhaka');
    await page.getByLabel(/area/i).fill('Dhanmondi');
    await page.getByTestId('checkout-save-details-btn').click();

    await page.getByTestId('place-order-btn').click();

    // 6. Order Confirmation
    await expect(page).toHaveURL(/\/order\/confirmation/, { timeout: 15_000 });
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    // 7. Track Order page reachable
    await page.goto('/track-order');
    await expect(page.getByRole('heading', { name: /track your order/i })).toBeVisible();
  });

  test('API-down graceful degradation: home renders fallback without white screen', async ({
    page,
  }) => {
    await setScenario('error', true);
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('header')).toBeVisible();
    await expect(page.locator('main')).toBeVisible();
    await expect(page.locator('body')).not.toBeEmpty();
  });
});
