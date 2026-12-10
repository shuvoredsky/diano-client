import { test, expect } from '@playwright/test';

const MOCK_API_BASE = 'http://127.0.0.1:4010';

async function setScenario(mode: string, resetState = true) {
  await fetch(`${MOCK_API_BASE}/__mock/scenario`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode, delayMs: 0, resetState }),
  });
}

test.describe('Section 3 — Cart E2E (Add, Qty, Validate Warning, Remove, Empty)', () => {
  test.beforeEach(async () => {
    await setScenario('default', true);
  });

  test('PDP add to cart -> mini cart drawer -> /cart qty change, stock validation warning, remove -> empty', async ({
    page,
  }) => {
    // 1. Add item from PDP
    await page.goto('/products/emerald-cotton-panjabi');
    await page.getByTestId('pdp-add-to-cart').click();
    await expect(page.getByTestId('mini-cart-drawer')).toBeVisible();
    await expect(page.getByTestId('cart-count')).toHaveText('1');

    // 2. Navigate to /cart from drawer
    await page.getByRole('link', { name: /view cart/i }).click();
    await expect(page).toHaveURL(/\/cart$/);
    await expect(page.getByTestId('cart-line-v-em-m')).toBeVisible();
    await expect(page.getByTestId('cart-subtotal')).toContainText('1,850.00');

    // 3. Increment quantity -> server recalculates subtotal
    await page.getByRole('button', { name: /increase quantity/i }).click();
    await expect(page.getByTestId('cart-subtotal')).toContainText('3,700.00');

    // 4. Stock validation warning blocks checkout
    await setScenario('cart-stock-issue', false);
    await page.reload();
    await expect(page.getByTestId('cart-validation-banner')).toContainText(/only 1 unit left/i);
    await expect(page.getByTestId('cart-checkout-cta')).toBeDisabled();

    // 5. Remove item -> empty state
    await setScenario('default', false);
    await page.getByTestId('cart-remove-v-em-m').click();
    await expect(page.getByText(/your shopping cart is empty/i)).toBeVisible();
  });
});

