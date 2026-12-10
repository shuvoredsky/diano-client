import { test, expect } from '@playwright/test';

const MOCK_API_BASE = 'http://127.0.0.1:4010';

async function setScenario(mode: string, resetState = true) {
  await fetch(`${MOCK_API_BASE}/__mock/scenario`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode, delayMs: 0, resetState }),
  });
}

test.describe('Section 5 — Payment Result & Order Confirmation E2E', () => {
  test.beforeEach(async () => {
    await setScenario('default', true);
  });

  test('SSLCOMMERZ mock gateway success -> /payment/result verifies server PAID + strips URL params -> confirmation', async ({
    page,
  }) => {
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

    // Switch to SSLCOMMERZ
    await page.getByTestId('payment-option-SSLCOMMERZ').click();
    await page.getByTestId('place-order-btn').click();

    // Redirected to mock gateway page
    await expect(page).toHaveURL(/\/mock-gateway\/sslcommerz/, { timeout: 15000 });
    await page.getByTestId('gateway-pay-success').click();

    // Back at /payment/result: URL params stripped & server PAID rendered
    await expect(page).toHaveURL(/\/payment\/result$/, { timeout: 15000 });
    await expect(page.getByTestId('payment-result-card')).toHaveAttribute('data-payment-status', 'PAID');
    await expect(page.getByText(/payment confirmed/i)).toBeVisible();

    await page.getByRole('link', { name: /view order confirmation/i }).click();
    await expect(page).toHaveURL(/\/order\/confirmation$/);
    await expect(page.getByTestId('order-confirmation-card')).toBeVisible();
  });

  test('URL tampering proof: ?status=success renders FAILED when server says FAILED, plus cancelled & fallback', async ({
    page,
  }) => {
    // 1. Tampered URL says status=success, server says FAILED
    await setScenario('payment-failed', false);
    await page.goto('/payment/result?orderId=ord-live-1&status=success&tranId=FAKE');
    await expect(page).toHaveURL(/\/payment\/result$/);
    await expect(page.getByText(/payment failed/i)).toBeVisible({ timeout: 10000 });
    await expect(page.getByTestId('retry-payment-btn')).toBeVisible();

    // 2. Server says CANCELLED
    await setScenario('payment-cancelled', false);
    await page.goto('/payment/result?orderId=ord-live-1&status=cancel');
    await expect(page.getByText(/payment cancelled/i)).toBeVisible({ timeout: 10000 });

    // 3. Direct visit to /order/confirmation without snapshot -> safe fallback
    await page.goto('/order/confirmation');
    await expect(page.getByTestId('order-confirmation-fallback')).toBeVisible();
  });
});
