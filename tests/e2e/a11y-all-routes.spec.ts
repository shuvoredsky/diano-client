import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

async function auditRoutes(page: Page, routes: string[]) {
  const hydrationWarnings: string[] = [];
  const onConsole = (msg: { type: () => string; text: () => string }) => {
    const text = msg.text();
    if (/hydrat/i.test(text) && (msg.type() === 'error' || msg.type() === 'warning')) {
      hydrationWarnings.push(text);
    }
  };
  page.on('console', onConsole);

  for (const route of routes) {
    await page.goto(route, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(100);

    await page.evaluate(() => {
      document.documentElement.classList.remove('dark');
      document.documentElement.classList.add('light');
    });
    const axeLight = await new AxeBuilder({ page }).analyze();
    const seriousLight = axeLight.violations.filter((v) =>
      ['serious', 'critical'].includes(v.impact ?? '')
    );
    expect(seriousLight, `Light axe on ${route}`).toEqual([]);

    await page.evaluate(() => {
      document.documentElement.classList.remove('light');
      document.documentElement.classList.add('dark');
    });
    await page.waitForTimeout(150);
    const axeDark = await new AxeBuilder({ page }).analyze();
    const seriousDark = axeDark.violations.filter((v) =>
      ['serious', 'critical'].includes(v.impact ?? '')
    );
    expect(seriousDark, `Dark axe on ${route}`).toEqual([]);
  }

  page.off('console', onConsole);
  expect(hydrationWarnings).toEqual([]);
}

test.describe('Section 5 — Full-Route Accessibility (Light + Dark) & Zero Hydration Warnings', () => {
  test('storefront catalog routes pass axe light+dark with 0 hydration warnings', async ({ page }) => {
    test.setTimeout(60_000);
    await auditRoutes(page, [
      '/',
      '/categories/men',
      '/search?q=cotton',
      '/sections/eid-collection',
      '/products/emerald-cotton-panjabi',
    ]);
  });

  test('transactional & auth routes pass axe light+dark with 0 hydration warnings', async ({ page }) => {
    test.setTimeout(60_000);
    await auditRoutes(page, ['/cart', '/track-order', '/login', '/register', '/forgot-password']);
  });

  test('CMS, contact & 404 routes pass axe light+dark with 0 hydration warnings', async ({ page }) => {
    test.setTimeout(60_000);
    await auditRoutes(page, ['/pages/privacy-policy', '/contact', '/this-route-does-not-exist-404']);
  });
});
