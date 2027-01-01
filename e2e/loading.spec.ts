import { openDemo } from './people';
import { expect, test } from './test';

test('a tapped page opens at once, also when the server is slow', async ({
  page,
}) => {
  const shop = await openDemo(page);
  await page.goto(shop);
  await page.waitForLoadState('networkidle');
  // Only the pages themselves are slow. Their outlines were fetched before the tap.
  await page.route('**/shop/**', async (route) => {
    const headers = route.request().headers();
    if (headers['rsc'] && !headers['next-router-prefetch']) {
      await new Promise((done) => setTimeout(done, 2000));
    }
    await route.continue();
  });
  const menu = page.getByRole('navigation', { name: 'Main' });
  for (const name of ['Items', 'Udhaar']) {
    await menu.getByRole('link', { name, exact: true }).click();
    await expect(page.locator('main[aria-busy]')).toBeVisible({ timeout: 700 });
    await expect(menu.getByRole('link', { name, exact: true })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible();
    await expect(page.locator('main[aria-busy]')).toHaveCount(0);
  }
});
