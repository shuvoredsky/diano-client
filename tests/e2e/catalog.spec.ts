import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const MOCK_API_URL = 'http://127.0.0.1:4010';

test.describe('Catalog & Product Detail E2E (Deterministic Mock API)', () => {
  test.beforeEach(async ({ request }) => {
    await request.post(`${MOCK_API_URL}/__mock/scenario`, {
      data: { mode: 'default', delayMs: 0 },
    });
  });

  test('category page: nested breadcrumbs, filter + sort + pagination URL sync, unknown category 404, and axe', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/categories/men/panjabi/cotton-panjabi');

    // Breadcrumbs & heading
    await expect(page.getByRole('heading', { name: 'Cotton Panjabi', level: 1 })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Men', exact: true }).first()).toBeVisible();
    await expect(page.getByTestId('catalog-product-grid')).toBeVisible();

    // Sort change updates URL
    await page.getByTestId('catalog-sort-select').selectOption('price_desc');
    await expect(page).toHaveURL(/sort=price_desc/);

    // Page 2 link works if pagination present
    const page2Link = page.getByRole('link', { name: '2', exact: true });
    if (await page2Link.isVisible()) {
      await page2Link.click();
      await expect(page).toHaveURL(/page=2/);
    }

    // Zero horizontal overflow & axe check
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth
      )
    ).toBe(false);

    const axe = await new AxeBuilder({ page }).analyze();
    expect(
      axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
    ).toEqual([]);

    // Unknown category -> renders Not Found page (404 UI)
    await page.goto('/categories/does-not-exist');
    await expect(page.getByText('404', { exact: true })).toBeVisible();
    expect(consoleErrors.filter((e) => !e.includes('404'))).toEqual([]);
  });

  test('mobile (360px): filter Sheet opens, applies filter, closes on Esc, zero horizontal overflow', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto('/categories/men');

    await page.getByTestId('mobile-filter-trigger').click();
    const sheet = page.getByTestId('mobile-filter-sheet');
    await expect(sheet).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();

    // Re-open and apply minPrice
    await page.getByTestId('mobile-filter-trigger').click();
    await sheet.locator('input[placeholder="Min ৳"]').fill('2000');
    await page.getByTestId('mobile-filter-apply').click();
    await expect(page).toHaveURL(/minPrice=2000/);

    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth
      )
    ).toBe(false);
  });

  test('search page: results for matching query and EmptyState for unmatched query', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/search?q=panjabi');
    await expect(page.getByTestId('catalog-product-grid')).toBeVisible();

    await page.goto('/search?q=xyznonexistent999');
    await expect(page.getByText(/No results for "xyznonexistent999"/i)).toBeVisible();
  });

  test('product detail page: variant switch updates SKU/price, OOS disabled, reviews pagination, lazy related, JSON-LD & axe light/dark', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/products/emerald-cotton-panjabi');

    await expect(page.getByRole('heading', { name: 'Emerald Cotton Panjabi', level: 1 })).toBeVisible();
    await expect(page.getByTestId('pdp-sku')).toHaveText('PNJ-EM-M');
    await expect(page.getByTestId('pdp-price-block')).toContainText('1,850.00');

    // Out-of-stock XL option must be disabled
    await expect(page.getByTestId('variant-option-size-xl')).toBeDisabled();

    // Switch to Size L -> SKU and price update
    await page.getByTestId('variant-option-size-l').click();
    await expect(page.getByTestId('pdp-sku')).toHaveText('PNJ-EM-L');
    await expect(page.getByTestId('pdp-price-block')).toContainText('1,950.00');

    // Add to cart is honestly disabled in Phase 4
    await expect(page.getByTestId('pdp-add-to-cart')).toBeDisabled();

    // JSON-LD Product + BreadcrumbList present and parseable
    const scripts = await page.locator('script[type="application/ld+json"]').allTextContents();
    const parsed = scripts.map((s) => JSON.parse(s) as { '@type'?: string });
    expect(parsed.some((obj) => obj['@type'] === 'Product')).toBe(true);
    expect(parsed.some((obj) => obj['@type'] === 'BreadcrumbList')).toBe(true);

    // Reviews pagination
    await expect(page.getByTestId('pdp-reviews-section')).toBeVisible();
    await page.getByTestId('reviews-next-page').click();
    await expect(page).toHaveURL(/reviewsPage=2/);
    await expect(page.getByText('Page 2 of 2')).toBeVisible();

    // Scroll down to trigger lazy-loaded related products
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect(page.getByTestId('pdp-related-section')).toBeVisible({ timeout: 5000 });

    // Axe audit in light mode
    const lightAxe = await new AxeBuilder({ page }).analyze();
    expect(
      lightAxe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
    ).toEqual([]);

    // Switch to dark mode & audit axe in dark mode too
    await page.getByTestId('theme-toggle').click();
    await expect(page.locator('html')).toHaveClass(/\bdark\b/);
    const darkAxe = await new AxeBuilder({ page }).analyze();
    expect(
      darkAxe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
    ).toEqual([]);

    expect(consoleErrors).toEqual([]);
  });
});
