import fs from 'node:fs';
import path from 'node:path';
import { test } from '@playwright/test';

const SCREENS_DIR = path.resolve(process.cwd(), 'tests/e2e/__screens__');

test.describe('Visual Alignment Screenshot Capture (gitignored)', () => {
  test('captures Home and PDP at 360px and 1280px in light and dark modes', async ({ page }) => {
    fs.mkdirSync(SCREENS_DIR, { recursive: true });

    const targets = [
      { name: 'home', path: '/' },
      { name: 'pdp', path: '/products/emerald-cotton-panjabi' },
    ];

    for (const target of targets) {
      for (const width of [360, 1280]) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(target.path, { waitUntil: 'networkidle' });

        await page.evaluate(() => document.documentElement.classList.remove('dark'));
        await page.screenshot({
          path: path.join(SCREENS_DIR, `${target.name}-${width}-light.png`),
          fullPage: false,
        });

        await page.evaluate(() => document.documentElement.classList.add('dark'));
        await page.screenshot({
          path: path.join(SCREENS_DIR, `${target.name}-${width}-dark.png`),
          fullPage: false,
        });
      }
    }
  });
});
