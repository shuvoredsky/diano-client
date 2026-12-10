import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

const SCREENS_DIR = path.resolve(process.cwd(), 'tests/e2e/__screens__');

async function verifyViewportAndCapture(
  page: import('@playwright/test').Page,
  targets: Array<{ name: string; path: string; capture?: boolean }>
) {
  fs.mkdirSync(SCREENS_DIR, { recursive: true });

  for (const target of targets) {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(target.path, { waitUntil: 'domcontentloaded' });
    await page.locator('main, h1').first().waitFor({ state: 'visible', timeout: 15000 });

    for (const width of [360, 768, 1280]) {
      await page.setViewportSize({ width, height: 900 });

      for (const mode of ['light', 'dark'] as const) {
        await page.evaluate((isDark) => {
          document.documentElement.classList.toggle('dark', isDark);
        }, mode === 'dark');

        const overflow = await page.evaluate(() => {
          return document.documentElement.scrollWidth - window.innerWidth;
        });
        expect(
          overflow,
          `Horizontal overflow on ${target.path} at ${width}px (${mode})`
        ).toBeLessThanOrEqual(1);

        if (target.capture && (width === 360 || width === 1280)) {
          await page.screenshot({
            path: path.join(SCREENS_DIR, `${target.name}-${width}-${mode}.png`),
            fullPage: false,
          });
        }
      }
    }
  }
}

test.describe('Section 8 — Responsive & Visual Audit (360/768/1280, Light+Dark)', () => {
  test.setTimeout(90_000);

  test('storefront catalog routes have 0 horizontal overflow and capture light/dark screens', async ({
    page,
  }) => {
    await verifyViewportAndCapture(page, [
      { name: 'home', path: '/', capture: true },
      { name: 'category', path: '/categories/men' },
      { name: 'pdp', path: '/products/emerald-cotton-panjabi', capture: true },
    ]);
  });

  test('transactional, CMS, contact & 404 routes have 0 horizontal overflow', async ({ page }) => {
    await verifyViewportAndCapture(page, [
      { name: 'cart', path: '/cart', capture: true },
      { name: 'track-order', path: '/track-order' },
      { name: 'cms-page', path: '/pages/privacy-policy' },
      { name: 'contact', path: '/contact', capture: true },
      { name: 'not-found', path: '/non-existent-404' },
    ]);
  });
});
