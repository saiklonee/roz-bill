import { expect, test } from '@playwright/test';

test('three items, the payment, and "Bill done"', async ({
  page,
  isMobile,
}) => {
  await page.goto('/shop/demo/bill');
  await page.getByRole('button', { name: /^Milk 500 ml/ }).click();
  await page.getByRole('button', { name: /^Glucose biscuits/ }).click();
  await page.getByRole('button', { name: /^Glucose biscuits/ }).click();
  await page.getByRole('button', { name: /^Sugar/ }).click();
  await page.getByRole('button', { name: /^Sugar/ }).click();
  if (isMobile) await page.getByRole('button', { name: '3 items ₹74' }).click();

  const bill = page.getByRole('region', { name: 'This bill' });
  await expect(bill.getByText('₹74')).toBeVisible();
  await bill.getByRole('button', { name: 'Less Glucose biscuits' }).click();
  await expect(bill.getByText('₹64')).toBeVisible();
  await bill.getByRole('button', { name: 'Take payment' }).click();
  await expect(bill.getByText('For a ₹100 note, give back ₹36')).toBeVisible();
  await bill.getByRole('button', { name: 'Cash' }).click();
  await expect(bill.getByText('Bill A-149, paid in cash')).toBeVisible();
  await bill.getByRole('button', { name: 'New bill' }).click();
  await expect(page.getByText('₹64')).toHaveCount(0);
});

test('search finds an item, and says when there is none', async ({ page }) => {
  await page.goto('/shop/demo/bill');
  await page.getByLabel('Find an item').fill('dal');
  await expect(page.getByRole('button', { name: /^Toor dal/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Milk/ })).toHaveCount(0);
  await page.getByLabel('Find an item').fill('zzz');
  await expect(page.getByText('No item with that name.')).toBeVisible();
});

test('the browser remembers light and dark', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/shop/demo');
  const html = page.locator('html');
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: 'Theme: Dark' }).click();
  await expect(html).toHaveAttribute('data-theme', 'light');
  await page.reload();
  await expect(html).toHaveAttribute('data-theme', 'light');
});

test('nothing is wider than the screen', async ({ page }) => {
  for (const path of ['', '/bill', '/items', '/udhaar', '/more']) {
    await page.goto(`/shop/demo${path}`);
    const extra = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(extra, path).toBeLessThanOrEqual(0);
  }
});
