import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { logInAs, newPerson, openDemo } from './people';

test('the link opens a full shop, and the same one the next time', async ({
  page,
}) => {
  const blocked: string[] = [];
  page.on('console', (message) => {
    if (/Content Security Policy/i.test(message.text())) {
      blocked.push(message.text());
    }
  });
  await page.goto('/');
  await page.getByRole('link', { name: 'Try demo shop' }).click();
  await page.waitForURL(/\/shop\/[0-9a-f-]{36}$/, { timeout: 10_000 });
  const shop = new URL(page.url()).pathname;
  const main = page.getByRole('main');
  await expect(main.getByText('Bath soap').first()).toBeVisible();
  await page.goto(`${shop}/more/days`);
  await expect(main.getByRole('link').nth(20)).toBeVisible();
  expect(blocked).toEqual([]);

  expect(await openDemo(page)).toBe(shop);
  // The old address still works for people who have it.
  await page.goto('/shop/demo/items');
  await page.waitForURL(`**${shop}`);
});

test('two visitors do not see each other', async ({ page, browser }) => {
  const mine = await openDemo(page);
  const other = await (await browser.newContext()).newPage();
  const theirs = await openDemo(other);
  expect(theirs).not.toBe(mine);

  const response = await other.goto(mine);
  expect(response!.status()).toBe(404);
  await page.goto(`${mine}/udhaar`);
  await page.getByRole('link', { name: /^Suresh/ }).click();
  await page.getByRole('button', { name: 'Payment received' }).click();
  await page.getByLabel('Amount in ₹').fill('123');
  await page.getByRole('button', { name: 'Save payment' }).click();
  // The window closes when the phone has saved it.
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.reload();
  await expect(page.getByText('− ₹123')).toBeVisible();
  await other.goto(`${theirs}/udhaar`);
  await other.getByRole('link', { name: /^Suresh/ }).click();
  await expect(other.getByRole('heading', { name: 'Suresh' })).toBeVisible();
  await expect(other.getByText('− ₹123')).toHaveCount(0);
});

test('a visitor needs a login for a real shop', async ({ page }) => {
  const shop = await openDemo(page);
  await page.goto('/start');
  await expect(page).toHaveURL(/\/login$/);
  await page.goto(`${shop}/more`);
  await page.getByRole('main').getByText('Start my shop').click();
  await expect(page).toHaveURL(/\/login$/);
  // The front page is the welcome page, not the demo shop.
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Try demo shop' })).toBeVisible();
});

test('a shop owner can look at the demo and keeps the login', async ({
  page,
}) => {
  await logInAs(page, await newPerson());
  await openDemo(page);
  // A demo shop is not a shop of their own, so they can still start one.
  await page.goto('/');
  await expect(page).toHaveURL(/\/start$/);
});

test('the owner downloads everything and deletes the shop', async ({
  page,
}) => {
  const shop = await openDemo(page);
  await page.goto(`${shop}/more/settings`);
  const downloading = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Bills', exact: true }).click();
  const file = await downloading;
  expect(file.suggestedFilename()).toMatch(/^rozbill-bills-[\d-]+\.csv$/);
  const lines = (await readFile(await file.path(), 'utf8')).split('\r\n');
  expect(lines[0]).toContain('bill,sold_at');
  expect(lines.length).toBeGreaterThan(300);

  await page.getByRole('button', { name: 'Delete my shop' }).click();
  const name = page.getByLabel('Type Ramesh Kirana to delete it');
  await name.fill('Something else');
  await page.getByRole('button', { name: 'Delete for ever' }).click();
  await expect(page.getByText('not the name of this shop')).toBeVisible();
  await name.fill('Ramesh Kirana');
  await page.getByRole('button', { name: 'Delete for ever' }).click();
  await expect(page.getByRole('link', { name: 'Try demo shop' })).toBeVisible();
  // Nothing of it is on the phone either.
  expect(
    await page.evaluate(async () => [
      localStorage.length,
      (await indexedDB.databases()).filter((one) =>
        one.name?.startsWith('rozbill:'),
      ).length,
    ]),
  ).toEqual([0, 0]);
  await page.goto(shop);
  await expect(page).toHaveURL(/\/login$/);
});

test('nobody makes demo logins without the demo page', async ({ request }) => {
  const response = await request.post('/api/auth/sign-in/anonymous', {
    data: {},
  });
  expect(response.status()).toBe(404);
});

test('the privacy page is there without a login, also in Hindi', async ({
  page,
}) => {
  const headers = (await page.goto('/privacy'))!.headers();
  expect(headers['content-security-policy']).toContain("default-src 'self'");
  expect(headers['x-content-type-options']).toBe('nosniff');
  await expect(page.getByText('How to delete it')).toBeVisible();
  await expect(page.locator('a[href^="mailto:"]')).toBeVisible();
  await page
    .context()
    .addCookies([{ name: 'language', value: 'hi', url: page.url() }]);
  await page.reload();
  await expect(page.getByText('कैसे हटाएं')).toBeVisible();
});
