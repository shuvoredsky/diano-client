import http from 'node:http';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const MOCK_SITE_CONFIG = {
  success: true,
  data: {
    storeName: 'DIANO',
    tagline: 'Modern Bangladeshi lifestyle & essentials',
    phone: '+8801700000000',
    email: 'support@diano.com',
    address: 'Banani, Dhaka',
    socialLinks: {
      facebook: 'https://facebook.com/diano',
    },
    contact: {
      supportPhone: '+8801700000000',
      supportEmail: 'support@diano.com',
      address: 'Banani, Dhaka',
      supportHours: '10:00 AM - 8:00 PM',
    },
  },
};

const MOCK_CATEGORIES = {
  success: true,
  data: [
    {
      id: 'cat-men',
      name: 'Men',
      slug: 'men',
      children: [
        {
          id: 'cat-panjabi',
          name: 'Panjabi',
          slug: 'panjabi',
          children: [
            {
              id: 'cat-cotton',
              name: 'Cotton Panjabi',
              slug: 'cotton-panjabi',
            },
          ],
        },
      ],
    },
    {
      id: 'cat-women',
      name: 'Women',
      slug: 'women',
      children: [],
    },
  ],
};

const MOCK_PAGES = {
  success: true,
  data: [
    { slug: 'privacy-policy', title: 'Privacy Policy', type: 'POLICY' },
    { slug: 'about-us', title: 'About Us', type: 'ABOUT' },
  ],
};

const MOCK_ANNOUNCEMENTS = {
  success: true,
  data: [
    {
      id: 'ann-eid-2026',
      title: 'Free delivery across Dhaka on orders over ৳2,000',
      linkUrl: '/search',
      ctaText: 'Shop now',
    },
  ],
};

let mockServer: http.Server | null = null;

async function startMockApiServer(): Promise<void> {
  mockServer = http.createServer((req, res) => {
    res.setHeader('Content-Type', 'application/json');
    const url = new URL(req.url ?? '/', 'http://127.0.0.1:5000');

    if (url.pathname === '/api/v1/public/site-config') {
      res.end(JSON.stringify(MOCK_SITE_CONFIG));
      return;
    }
    if (url.pathname === '/api/v1/categories') {
      res.end(JSON.stringify(MOCK_CATEGORIES));
      return;
    }
    if (url.pathname === '/api/v1/public/pages') {
      res.end(JSON.stringify(MOCK_PAGES));
      return;
    }
    if (url.pathname === '/api/v1/public/banners') {
      res.end(JSON.stringify(MOCK_ANNOUNCEMENTS));
      return;
    }

    res.statusCode = 404;
    res.end(JSON.stringify({ success: false, message: 'Not found' }));
  });

  await new Promise<void>((resolve) => {
    mockServer!.on('error', () => {
      // Port 5000 already in use (real diano-server running); proceed without overriding
      mockServer = null;
      resolve();
    });
    mockServer!.listen(5000, '127.0.0.1', () => resolve());
  });
}

test.describe('Storefront Shell E2E', () => {
  test.beforeAll(async () => {
    await startMockApiServer();
  });

  test.afterAll(async () => {
    if (mockServer) {
      await new Promise<void>((resolve) => mockServer!.close(() => resolve()));
      mockServer = null;
    }
  });

  test('desktop (1280px): mega-menu, announcement dismiss, theme toggle, and zero axe serious/critical issues', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');

    // Landmarks present
    await expect(page.locator('header')).toBeVisible();
    await expect(page.locator('main#main-content')).toBeVisible();
    await expect(page.locator('footer')).toBeVisible();

    // Announcement bar dismiss (if served by mock or backend)
    const announcementBar = page.getByTestId('announcement-bar');
    if (await announcementBar.isVisible()) {
      await page.getByTestId('announcement-dismiss').click();
      await expect(announcementBar).toBeHidden();
    }

    // Desktop mega-menu opens if categories present
    const menTrigger = page.getByTestId('mega-trigger-men');
    if (await menTrigger.isVisible()) {
      await menTrigger.click();
      await expect(page.getByTestId('mega-menu-panel')).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.getByTestId('mega-menu-panel')).toBeHidden();
    }

    // Theme toggle works
    const html = page.locator('html');
    const beforeDark = await html.evaluate((el) => el.classList.contains('dark'));
    await page.getByTestId('theme-toggle').click();
    await expect(html).toHaveClass(beforeDark ? /^(?!.*\bdark\b).*$/ : /\bdark\b/);

    // Accessibility audit (0 serious or critical violations)
    const axeResults = await new AxeBuilder({ page }).analyze();
    const blocking = axeResults.violations.filter(
      (v) => v.impact === 'serious' || v.impact === 'critical'
    );
    expect(blocking, JSON.stringify(blocking, null, 2)).toEqual([]);
  });

  test('tablet (768px): renders without horizontal overflow', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto('/');

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(hasOverflow).toBe(false);
  });

  test('mobile (360px): bottom nav visible, drawer opens & closes on Esc, zero axe serious/critical issues', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto('/');

    await expect(page.getByTestId('mobile-bottom-nav')).toBeVisible();

    const trigger = page.getByTestId('mobile-menu-trigger');
    await expect(trigger).toBeVisible();
    await trigger.click();

    const drawer = page.getByTestId('mobile-category-drawer');
    await expect(drawer).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(drawer).toBeHidden();

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(hasOverflow).toBe(false);

    const axeResults = await new AxeBuilder({ page }).analyze();
    const blocking = axeResults.violations.filter(
      (v) => v.impact === 'serious' || v.impact === 'critical'
    );
    expect(blocking, JSON.stringify(blocking, null, 2)).toEqual([]);
  });
});
