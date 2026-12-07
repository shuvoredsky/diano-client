import { expect, test } from '@playwright/test';

test('home placeholder renders DIANO with zero console errors and working light/dark toggle', async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });
  page.on('pageerror', (err) => {
    consoleErrors.push(err.message);
  });

  await page.goto('/');

  await expect(page.getByRole('heading', { name: 'DIANO' })).toBeVisible();

  const html = page.locator('html');
  const toggleBtn = page.getByTestId('theme-toggle');
  await expect(toggleBtn).toBeVisible();

  const beforeDark = await html.evaluate((el) => el.classList.contains('dark'));
  await toggleBtn.click();
  await expect(html).toHaveClass(beforeDark ? /^(?!.*\bdark\b).*$/ : /\bdark\b/);

  expect(consoleErrors).toEqual([]);
});
