import { expect, test } from '@playwright/test';
import { openDemo } from './people';

test('three items, the payment, and "Bill done"', async ({
  page,
  isMobile,
}) => {
  await page.goto(`${await openDemo(page)}/bill`);
  await page.getByRole('button', { name: /^Milk 500 ml/ }).click();
  await page.getByRole('button', { name: /^Glucose biscuits/ }).click();
  await page.getByRole('button', { name: /^Glucose biscuits/ }).click();
  await page.getByRole('button', { name: /^Sugar/ }).click();
  await page.getByRole('button', { name: /^500 g/ }).click();
  if (isMobile) await page.getByRole('button', { name: '3 items ₹74' }).click();

  const bill = page.getByRole('region', { name: 'This bill' });
  await expect(bill.getByText('₹74')).toBeVisible();
  await bill.getByRole('button', { name: 'Less Glucose biscuits' }).click();
  await expect(bill.getByText('₹64')).toBeVisible();
  await bill.getByRole('button', { name: 'Take payment' }).click();
  await bill.getByRole('button', { name: /^Cash/ }).click();
  await bill.getByRole('button', { name: '₹100' }).click();
  await expect(bill.getByText('Give back ₹36')).toBeVisible();
  await bill.getByRole('button', { name: 'Cash received' }).click();
  await expect(bill.getByText(/^Bill A-\d+, paid in cash/)).toBeVisible();
  await bill.getByRole('button', { name: 'New bill' }).click();
  await expect(page.getByText('₹64')).toHaveCount(0);
});

test('search finds an item, and says when there is none', async ({ page }) => {
  await page.goto(`${await openDemo(page)}/bill`);
  await page.getByLabel('Find an item').fill('dal');
  await expect(page.getByRole('button', { name: /^Toor dal/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Milk 500/ })).toHaveCount(0);
  await page.getByLabel('Find an item').fill('zzz');
  await expect(page.getByText('No item with that name.')).toBeVisible();
});

test('the browser remembers light and dark', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto(`${await openDemo(page)}/more`);
  const html = page.locator('html');
  const choice = page.getByRole('main').getByRole('group', { name: 'Theme' });
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await choice.getByRole('button', { name: 'Light' }).click();
  await expect(html).toHaveAttribute('data-theme', 'light');
  await page.reload();
  await expect(html).toHaveAttribute('data-theme', 'light');
  // "Same as the phone" follows the phone again, also while the page is open.
  await choice.getByRole('button', { name: 'Same as the phone' }).click();
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(html).toHaveAttribute('data-theme', 'light');
});

test('nothing is wider than the screen', async ({ page }) => {
  const shop = await openDemo(page);
  for (const path of [
    '',
    '/bill',
    '/bill?practice=1',
    '/items',
    '/items/new',
    '/items/common',
    '/udhaar',
    '/more',
    '/more/bills',
    '/more/days',
    '/more/cash',
    '/more/settings',
    '/more/staff',
  ]) {
    await page.goto(`${shop}${path}`);
    const extra = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(extra, path).toBeLessThanOrEqual(0);
  }
});
