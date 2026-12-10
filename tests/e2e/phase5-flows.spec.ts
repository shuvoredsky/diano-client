import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const MOCK_API_BASE = 'http://127.0.0.1:4010';

async function setScenario(mode: string, delayMs = 0, resetState = true) {
  await fetch(`${MOCK_API_BASE}/__mock/scenario`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode, delayMs, resetState }),
  });
}

test.describe('Phase 5 — Auth, Account, Wishlist, Reviews, Track Order & Brand Tokens', () => {
  test.beforeEach(async () => {
    await setScenario('default', 0, true);
  });

  test('auth lifecycle: wrong password error, register, logout, protected redirect + returnTo, forgot/reset', async ({
    page,
  }) => {
    // 1. Protected route redirects to /login?returnTo=%2Faccount
    await page.goto('/account');
    await expect(page).toHaveURL(/\/login\?returnTo=%2Faccount/, { timeout: 15000 });

    // Phone tab exists and is disabled with Coming soon
    const phoneTab = page.getByRole('tab', { name: /phone/i });
    await expect(phoneTab).toBeDisabled();

    // 2. Wrong password shows error
    await page.getByLabel(/email address/i).fill('customer@diano.com');
    await page.getByLabel(/^password$/i).fill('WrongPass@999');
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page.getByTestId('login-error')).toContainText(/invalid email or password/i);

    // 3. Valid login returns to /account
    await page.getByLabel(/^password$/i).fill('Password@123');
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page).toHaveURL(/\/account$/);
    await expect(page.getByText(/ayesha rahman/i).first()).toBeVisible();

    // 4. Logout works
    await page.getByRole('button', { name: /sign out/i }).first().click();
    await page.waitForURL((url) => !url.pathname.startsWith('/account'), { timeout: 15000 });

    // 5. Register new account
    await page.goto('/register');
    await page.getByLabel(/full name/i).fill('Tariq Hasan');
    await page.getByLabel(/email address/i).fill('tariq@diano.com');
    await page.getByLabel(/^password$/i).fill('Secure@1234');
    await page.getByLabel(/confirm password/i).fill('Secure@1234');
    await page.getByRole('button', { name: /create account/i }).click();
    await page.waitForURL((url) => !url.pathname.startsWith('/register'), { timeout: 15000 });

    // 6. Forgot & reset password pages work cleanly
    await page.goto('/forgot-password');
    await page.getByLabel(/email address/i).fill('customer@diano.com');
    await page.getByRole('button', { name: /send reset link/i }).click();
    await expect(page.getByText(/if an account/i)).toBeVisible();

    await page.goto('/reset-password?token=valid-mock-token');
    await expect(page).toHaveURL(/\/reset-password$/); // token stripped from URL!
    await page.getByLabel('New password', { exact: true }).fill('NewPass@1234');
    await page.getByLabel('Confirm new password', { exact: true }).fill('NewPass@1234');
    await page.getByTestId('reset-submit').click();
    await expect(page.getByText(/password updated|password has been reset/i)).toBeVisible();
  });

  test('PDP wishlist toggle + review submit + duplicate 409 error + account addresses & order cancel', async ({
    page,
  }) => {
    // Guest clicking wishlist redirects to /login?returnTo=...
    await page.goto('/products/emerald-cotton-panjabi');
    await page.getByRole('button', { name: /save .* to wishlist|wishlist/i }).first().click();
    await expect(page).toHaveURL(/\/login\?returnTo=/);

    // Login -> returns to PDP
    await page.getByLabel(/email address/i).fill('customer@diano.com');
    await page.getByLabel(/^password$/i).fill('Password@123');
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page).toHaveURL(/\/products\/emerald-cotton-panjabi/);

    // Submit review -> moderation notice
    await page.getByLabel(/your review/i).fill('Handcrafted cotton feels super light and crisp.');
    await page.getByRole('button', { name: /submit review/i }).click();
    await expect(page.getByTestId('review-moderation-notice')).toBeVisible();

    // Duplicate review -> 409 error
    await page.getByLabel(/your review/i).fill('Second duplicate review submission test.');
    await page.getByRole('button', { name: /submit review/i }).click();
    await expect(page.getByTestId('review-submit-error')).toContainText(/already reviewed/i);

    // Non-purchaser -> 403 forbidden error
    await setScenario('review-forbidden', 0, false);
    await page.getByLabel(/your review/i).fill('Attempting review without verified purchase.');
    await page.getByRole('button', { name: /submit review/i }).click();
    await expect(page.getByTestId('review-submit-error')).toContainText(/verified/i);
    await setScenario('default', 0, false);

    // Wishlist add/remove verification on /account/wishlist
    await page.goto('/account/wishlist');
    await expect(page.getByText('Emerald Cotton Panjabi')).toBeVisible({ timeout: 10000 });
    await page.getByRole('button', { name: /remove/i }).first().click();
    await expect(page.getByText(/wishlist is empty/i)).toBeVisible();
  });

  test('account addresses CRUD (add/edit/delete), mock Socket.IO order:status push, and COD order cancel', async ({
    page,
  }) => {
    await page.goto('/login');
    await page.getByLabel(/email address/i).fill('customer@diano.com');
    await page.getByLabel(/^password$/i).fill('Password@123');
    await page.getByRole('button', { name: /sign in/i }).click();
    await page.waitForURL((url) => !url.pathname.startsWith('/login'), { timeout: 15000 });

    // Full Account Addresses CRUD (Add -> Edit -> Delete)
    await page.goto('/account/addresses');
    await expect(page.getByText(/house 14, road 7, banani/i)).toBeVisible({ timeout: 10000 });
    await page.getByTestId('add-address-btn').click();
    await page.getByLabel(/full name/i).fill('Office Reception');
    await page.getByLabel(/phone/i).fill('01812345678');
    await page.getByLabel(/address line/i).fill('Level 5, Gulshan Avenue');
    await page.getByLabel(/district/i).fill('Dhaka');
    await page.getByLabel(/city/i).fill('Gulshan');
    await page.getByRole('button', { name: /save address/i }).click();
    await expect(page.getByText(/level 5, gulshan avenue/i)).toBeVisible();

    // Edit newly added address
    await page.getByRole('button', { name: /edit/i }).last().click();
    await page.getByLabel(/address line/i).fill('Level 6, Gulshan Avenue');
    await page.getByRole('button', { name: /update address|save address/i }).click();
    await expect(page.getByText(/level 6, gulshan avenue/i)).toBeVisible();

    // Delete newly added address
    await page.getByRole('button', { name: /delete/i }).last().click();
    await expect(page.getByText(/level 6, gulshan avenue/i)).not.toBeVisible();

    // Mock Socket.IO order:status live update on /account/orders
    await page.routeWebSocket(/\/socket\.io\//, (ws) => {
      ws.send('0{"sid":"mock-sid","upgrades":[],"pingInterval":25000,"pingTimeout":20000}');
      ws.onMessage((msg) => {
        if (String(msg).startsWith('40')) {
          ws.send('40{"sid":"ns-sid"}');
          ws.send(
            '42["order:status",{"id":"ord-1","type":"order:status","orderNumber":"DNO-2026-1001","status":"SHIPPED","summary":"Order DNO-2026-1001 shipped via courier!"}]'
          );
        }
      });
    });

    // Account orders list -> socket toast -> detail -> cancel pending COD order
    await page.goto('/account/orders');
    await expect(page.getByTestId('order-row-DNO-2026-1001')).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(/order dno-2026-1001 shipped via courier/i)).toBeVisible({
      timeout: 8000,
    });
    await page.getByRole('link', { name: /view details|DNO-2026-1001/i }).first().click();
    await expect(page).toHaveURL(/\/account\/orders\/ord-1/);
    await page.getByTestId('cancel-order-trigger').click();
    await page.getByTestId('cancel-order-confirm').click();
    await expect(page.getByTestId('order-detail-status')).toContainText(/cancelled/i);
  });

  test('public /track-order handles success, not-found, and 429 rate-limit safely', async ({
    page,
  }) => {
    await page.goto('/track-order');

    // Success
    await page.getByLabel(/order id/i).fill('DNO-2026-1001');
    await page.getByLabel(/phone number/i).fill('01712345678');
    await page.getByRole('button', { name: /track order/i }).click();
    await expect(page.getByTestId('track-order-result')).toContainText('DNO-2026-1001');

    // Not found
    await page.getByLabel(/order id/i).fill('DNO-9999-9999');
    await page.getByRole('button', { name: /track order/i }).click();
    await expect(page.getByTestId('track-order-error')).toContainText(/no order found/i);

    // Rate limited (429)
    await setScenario('rate-limit', 0, false);
    await page.getByRole('button', { name: /track order/i }).click();
    await expect(page.getByTestId('track-order-error')).toContainText(/too many tracking attempts/i);
  });

  test('single-place --brand-primary override updates computed styles across UI, plus a11y & viewport check', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await page.goto('/track-order');
    const submitBtn = page.getByRole('button', { name: /track order/i });
    const beforeBg = await submitBtn.evaluate((el) => getComputedStyle(el).backgroundColor);

    // Override ONLY --brand-primary on :root
    await page.evaluate(() => {
      document.documentElement.style.setProperty('--brand-primary', '#6d28d9');
    });
    const afterBg = await submitBtn.evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(afterBg).not.toBe(beforeBg);

    // Reset override & run axe in light and dark
    await page.evaluate(() => {
      document.documentElement.style.removeProperty('--brand-primary');
    });

    for (const width of [360, 768, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth
      );
      expect(overflow, `No horizontal overflow at ${width}px`).toBe(false);
    }

    const axeLight = await new AxeBuilder({ page }).analyze();
    const seriousLight = axeLight.violations.filter((v) =>
      ['serious', 'critical'].includes(v.impact ?? '')
    );
    expect(seriousLight).toEqual([]);

    await page.evaluate(() => document.documentElement.classList.add('dark'));
    const axeDark = await new AxeBuilder({ page }).analyze();
    const seriousDark = axeDark.violations.filter((v) =>
      ['serious', 'critical'].includes(v.impact ?? '')
    );
    expect(seriousDark).toEqual([]);

    expect(consoleErrors).toEqual([]);
  });
});
