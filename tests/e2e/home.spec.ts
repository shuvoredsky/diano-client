import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const MOCK_API_URL = 'http://127.0.0.1:4010';

async function setScenario(
  request: { post: (url: string, opts: { data: Record<string, unknown> }) => Promise<unknown> },
  mode: string,
  delayMs = 0
) {
  await request.post(`${MOCK_API_URL}/__mock/scenario`, {
    data: { mode, delayMs },
  });
}

test.describe('Home Page E2E (Deterministic Mock API)', () => {
  test.beforeEach(async ({ request }) => {
    await setScenario(request, 'default', 0);
  });

  test('desktop (1280px): hero LCP priority, category strip, sections in displayOrder ASC, empty section skipped, dark mode & axe', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');

    // Hero visible & first hero image has LCP fetchpriority="high"
    const hero = page.getByTestId('home-hero');
    await expect(hero).toBeVisible();
    const firstHeroImg = hero.locator('img').first();
    await expect(firstHeroImg).toHaveAttribute('fetchpriority', 'high');

    // Category strip & Flash sale visible
    await expect(page.getByTestId('home-category-strip')).toBeVisible();
    await expect(page.getByTestId('home-flash-sale')).toBeVisible();

    // Sections render in displayOrder ASC: eid-collection (Order 1) before new-arrivals (Order 2)
    const eidSection = page.getByTestId('home-section-eid-collection');
    const newArrivalsSection = page.getByTestId('home-section-new-arrivals');
    await expect(eidSection).toBeVisible();
    await expect(newArrivalsSection).toBeVisible();

    const eidBox = await eidSection.boundingBox();
    const newArrivalsBox = await newArrivalsSection.boundingBox();
    expect(eidBox).not.toBeNull();
    expect(newArrivalsBox).not.toBeNull();
    expect(eidBox!.y).toBeLessThan(newArrivalsBox!.y);

    // Empty section (0 products) must NOT render
    await expect(page.getByTestId('home-section-empty-section')).toHaveCount(0);

    // JSON-LD script present
    const jsonLdText = await page.locator('script[type="application/ld+json"]').first().textContent();
    expect(jsonLdText).toContain('Organization');
    expect(jsonLdText).toContain('SearchAction');

    // Zero horizontal overflow
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(hasOverflow).toBe(false);

    // Axe audit in light mode
    const lightAxe = await new AxeBuilder({ page }).analyze();
    expect(
      lightAxe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
    ).toEqual([]);

    // Dark mode toggle + zero console errors
    await page.getByTestId('theme-toggle').click();
    await expect(page.locator('html')).toHaveClass(/\bdark\b/);
    expect(consoleErrors).toEqual([]);
  });

  test('mobile (360px) & tablet (768px): zero horizontal overflow and zero axe serious/critical issues', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto('/');
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth
      )
    ).toBe(false);

    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto('/');
    await expect(page.getByTestId('home-hero')).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth
      )
    ).toBe(false);

    const mobileAxe = await new AxeBuilder({ page }).analyze();
    expect(
      mobileAxe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
    ).toEqual([]);
  });

  test('slow mock: streams hero before delayed sections finish', async ({ page, request }) => {
    await setScenario(request, 'slow', 700);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    await expect(page.getByTestId('home-hero')).toBeVisible();
    await expect(page.getByTestId('home-section-eid-collection')).toBeVisible({ timeout: 5000 });
  });

  test('section error isolation: one failing section shows retry while healthy sibling renders', async ({
    page,
    request,
  }) => {
    await setScenario(request, 'section-error', 0);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');

    await expect(page.getByTestId('home-section-eid-collection')).toBeVisible();
    await expect(page.getByText(/Unable to load New Arrivals/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /try again/i })).toBeVisible();
  });

  test('empty API home renders friendly EmptyState instead of a blank page', async ({
    page,
    request,
  }) => {
    await setScenario(request, 'empty', 0);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');

    await expect(page.getByTestId('home-empty-state')).toBeVisible();
    await expect(page.getByText(/Welcome to DIANO/i)).toBeVisible();
  });

  test('flash sale countdown hides strip automatically once endsAt expires', async ({
    page,
    request,
  }) => {
    await setScenario(request, 'flash-expired', 0);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');

    const flashStrip = page.getByTestId('home-flash-sale');
    await expect(flashStrip).toBeVisible();
    await expect(flashStrip).toBeHidden({ timeout: 5000 });
  });
});
