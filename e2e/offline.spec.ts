import type { Page } from '@playwright/test';
import pg from 'pg';
import { ownerUrl } from '../test/make-database';
import { logInAs, newPerson, newShop, openDay } from './people';
import { expect, test } from './test';

/** What is really on the server. */
async function onServer(shop: string) {
  const client = new pg.Client(ownerUrl('rozbill_e2e'));
  await client.connect();
  const { rows } = await client.query<{ bills: number; left: number }>(
    `select (select count(*)::int from bills where shop_id = $1) as bills,
       (select coalesce(sum(quantity), 0)::int from stock_movements where shop_id = $1) as left`,
    [shop.split('/').at(-1)],
  );
  await client.end();
  return rows[0]!;
}

/** A shop with soap for ₹10, and "stock" pieces of it. */
async function soapShop(page: Page, stock: string) {
  const person = await newPerson();
  const shop = `/shop/${await newShop(person, 'Asha Stores')}`;
  await logInAs(page, person);
  await page.goto(`${shop}/items/new`);
  await page.getByLabel('Name', { exact: true }).fill('Bath soap');
  await page.getByLabel('Price in ₹').fill('10');
  await page.getByText('Cost, stock and barcode').click();
  await page.getByLabel('Count the stock').check();
  await page.getByLabel('How much is there now').fill(stock);
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('link', { name: /^Bath soap/ })).toBeVisible();
  await openDay(page, shop, '500');
  return { shop, person };
}

async function sellSoap(page: Page, isMobile: boolean) {
  await page.getByRole('button', { name: /^Bath soap/ }).click();
  if (isMobile) await page.getByRole('button', { name: '1 item ₹10' }).click();
  const bill = page.getByRole('region', { name: 'This bill' });
  await bill.getByRole('button', { name: 'Take payment' }).click();
  await bill.getByRole('button', { name: /^Cash/ }).click();
  await bill.getByRole('button', { name: 'Cash received' }).click();
  await expect(bill.getByText(/^Bill \w-\d+, paid in cash/)).toBeVisible();
  await bill.getByRole('button', { name: 'New bill' }).click();
}

/** Until the phone has its copy of the app. */
const appIsSaved = (page: Page) =>
  page.evaluate(async () => void (await navigator.serviceWorker.ready));

const waiting = (page: Page, count: number) =>
  page.getByText(`${count} waiting`, { exact: true }).filter({ visible: true });

test('five bills without internet, the app closed and opened, and all five arrive once', async ({
  page,
  context,
  isMobile,
}) => {
  const { shop } = await soapShop(page, '20');
  await page.goto(`${shop}/bill`);
  await appIsSaved(page);
  await context.setOffline(true);
  for (let bill = 0; bill < 5; bill++) await sellSoap(page, isMobile);
  await expect(waiting(page, 5)).toBeVisible();
  await page.close();

  // From the home screen, still without internet.
  const again = await context.newPage();
  await again.goto('/');
  await expect(again).toHaveURL(`${shop}/bill`);
  await expect(waiting(again, 5)).toBeVisible();
  await expect(again.getByRole('button', { name: /^Bath soap/ })).toBeVisible();
  expect((await onServer(shop)).bills).toBe(0);

  await context.setOffline(false);
  await expect(again.getByText(/waiting$/)).toHaveCount(0);
  expect(await onServer(shop)).toEqual({ bills: 5, left: 15 });
});

test('the answer of the server gets lost: still one bill', async ({
  page,
  context,
  isMobile,
}) => {
  const { shop } = await soapShop(page, '20');
  await page.goto(`${shop}/bill`);
  await expect(page.getByRole('button', { name: /^Bath soap/ })).toBeVisible();
  let lost = 0;
  await context.route('**/api/sync', async (route) => {
    await route.fetch();
    await route.abort();
    lost++;
  });
  await sellSoap(page, isMobile);
  await expect(waiting(page, 1)).toBeVisible();
  await expect.poll(() => lost).toBeGreaterThan(0);
  expect(await onServer(shop)).toEqual({ bills: 1, left: 19 });

  await context.unroute('**/api/sync');
  await page.reload();
  await expect(page.getByText(/waiting$/)).toHaveCount(0);
  expect(await onServer(shop)).toEqual({ bills: 1, left: 19 });
});

test('two phones without internet sell the last item, and the owner is told', async ({
  page,
  context,
  browser,
  isMobile,
}) => {
  const { shop, person } = await soapShop(page, '1');
  const other = await browser.newContext(test.info().project.use);
  const second = await other.newPage();
  await logInAs(second, person);
  for (const phone of [page, second]) {
    await phone.goto(`${shop}/bill`);
    await expect(
      phone.getByRole('button', { name: /^Bath soap/ }),
    ).toBeVisible();
  }
  await context.setOffline(true);
  await other.setOffline(true);
  await sellSoap(page, isMobile);
  await sellSoap(second, isMobile);
  await context.setOffline(false);
  await other.setOffline(false);
  await expect(page.getByText(/waiting$/)).toHaveCount(0);
  await expect(second.getByText(/waiting$/)).toHaveCount(0);
  expect(await onServer(shop)).toEqual({ bills: 2, left: -1 });

  await page.goto(shop);
  await expect(
    page.getByText('1 sold more than you had. Count again?'),
  ).toBeVisible();
  await other.close();
});

test('every address opens without internet, and what needs it says so', async ({
  page,
  context,
}) => {
  const { shop } = await soapShop(page, '5');
  await page.goto(`${shop}/bill`);
  await appIsSaved(page);
  await context.setOffline(true);
  await page.goto(`${shop}/items`);
  await expect(page.getByText('This page needs internet.')).toBeVisible();
  await page.getByRole('link', { name: 'More', exact: true }).first().click();
  await page.getByRole('link', { name: 'Cash in and out' }).click();
  await page.getByLabel('Amount in ₹').fill('200');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('− ₹200')).toBeVisible();
  await page.goto(`${shop}/items`);
  await expect(page.getByText('This page needs internet.')).toBeVisible();
  // It comes back by itself.
  await context.setOffline(false);
  await expect(page.getByRole('link', { name: /^Bath soap/ })).toBeVisible();
});

test('the app can be added to the home screen', async ({ request }) => {
  const manifest = await (await request.get('/manifest.webmanifest')).json();
  expect(manifest).toMatchObject({ start_url: '/', display: 'standalone' });
  for (const { src } of manifest.icons) {
    expect((await request.get(src)).headers()['content-type']).toBe(
      'image/png',
    );
  }
});
