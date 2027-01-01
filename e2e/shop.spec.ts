import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import {
  prepareZXingModule as prepareReader,
  readBarcodes,
} from 'zxing-wasm/reader';
import {
  prepareZXingModule as prepareWriter,
  writeBarcode,
} from 'zxing-wasm/writer';
import { shopA } from '../db/seed';
import { logInAs, newPerson, newShop, openDay } from './people';
import { expect, test } from './test';

/** In Node there is no server that gives these files. */
const wasm = (kind: string) =>
  Uint8Array.from(
    readFileSync(`node_modules/zxing-wasm/dist/${kind}/zxing_${kind}.wasm`),
  ).buffer;
prepareReader({ overrides: { wasmBinary: wasm('reader') } });
prepareWriter({ overrides: { wasmBinary: wasm('writer') } });

/** A new shop that is open, with bread for ₹45 and sugar for ₹48 a kg. */
async function openShop(page: Page) {
  const person = await newPerson();
  const id = await newShop(person, 'Asha Stores', 'asha@upi');
  await logInAs(page, person);
  await page.goto(`/shop/${id}/items/common`);
  await page.getByLabel('Price of Bread, in ₹').fill('45');
  await page.getByLabel('Price of Sugar, in ₹').fill('48');
  await page.getByRole('button', { name: 'Add 2 items' }).click();
  await expect(page.getByRole('link', { name: /^Bread/ })).toBeVisible();
  await openDay(page, `/shop/${id}`, '500');
  return `/shop/${id}`;
}

const openBill = async (page: Page, isMobile: boolean) => {
  if (isMobile)
    await page.getByRole('button', { name: /^\d+ items? ₹/ }).click();
  return page.getByRole('region', { name: 'This bill' });
};

test('an item with stock, a correction, and a photo', async ({ page }) => {
  const shop = await openShop(page);
  await page.goto(`${shop}/items/new`);
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Write the name of the item.')).toBeVisible();
  await page.getByLabel('Name', { exact: true }).fill('Bath soap');
  await page.getByLabel('Price in ₹').fill('38.50');
  await page.getByText('Cost, stock and barcode').click();
  await page.getByLabel('Barcode', { exact: true }).fill('8901234567890');
  await page.getByLabel('Count the stock').check();
  await page.getByLabel('How much is there now').fill('12');
  await page.getByLabel('Tell me when').fill('10');
  await page.getByText('Picture', { exact: true }).click();
  const { image } = await writeBarcode('photo', { format: 'QRCode', scale: 8 });
  await page.getByLabel('Take or choose a photo').setInputFiles({
    name: 'photo.png',
    mimeType: 'image/png',
    buffer: Buffer.from(await image!.arrayBuffer()),
  });
  await expect(
    page.getByRole('button', { name: 'Remove the photo' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Save', exact: true }).click();

  await page.getByRole('link', { name: /^Bath soap/ }).click();
  await expect(page.getByText('12 left')).toBeVisible();
  const photo = page.getByRole('main').locator('img');
  await expect
    .poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBe(320);

  await page.getByRole('button', { name: 'Correct the stock' }).click();
  await page.getByLabel('What you counted').fill('9');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('9 left')).toBeVisible();
  await expect(page.getByText('At the start')).toBeVisible();
  await expect(page.getByText('Corrected')).toBeVisible();

  await page.goto(`${shop}/items`);
  await page.getByRole('button', { name: /^Low stock/ }).click();
  await expect(page.getByRole('link', { name: /^Bath soap/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /^Bread/ })).toHaveCount(0);

  // The barcode is taken now.
  await page.goto(`${shop}/items/new?code=8901234567890`);
  await page.getByLabel('Name', { exact: true }).fill('Other soap');
  await page.getByLabel('Price in ₹').fill('10');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Another item has this barcode.')).toBeVisible();
});

test('a real bill, paid by UPI, is on the server and can be cancelled', async ({
  page,
  isMobile,
}) => {
  const shop = await openShop(page);
  await page.goto(`${shop}/bill`);
  await page.getByRole('button', { name: /^Bread/ }).click();
  await page.getByRole('button', { name: /^Sugar/ }).click();
  await page.getByLabel('Or for this much money').fill('20');
  await page.getByRole('button', { name: 'Put on the bill' }).click();
  const bill = await openBill(page, isMobile);
  await expect(bill.getByText('₹65')).toBeVisible();
  await bill.getByRole('button', { name: 'Give a discount' }).click();
  await page.getByLabel('Discount in ₹').fill('5');
  await page.getByRole('button', { name: 'Give a discount' }).last().click();
  await expect(bill.getByText('₹60', { exact: true })).toBeVisible();

  await bill.getByRole('button', { name: 'Take payment' }).click();
  await bill.getByRole('button', { name: /^UPI/ }).click();
  const code = bill.getByRole('img', { name: /scans this code/ });
  await expect(code).toBeVisible();
  const [read] = await readBarcodes(
    new Blob([Uint8Array.from(await code.screenshot())]),
  );
  expect(read!.text).toBe(
    'upi://pay?pa=asha@upi&pn=Asha%20Stores&am=60.00&cu=INR&tn=B-1',
  );
  await bill.getByRole('button', { name: 'Money received' }).click();
  await expect(bill.getByText('Bill B-1, paid by UPI')).toBeVisible();
  const message = await bill
    .getByRole('link', { name: 'Send on WhatsApp' })
    .getAttribute('href');
  expect(new URL(message!).searchParams.get('text')).toContain('Total: ₹60');

  await page.goto(`${shop}/more/bills`);
  await page.getByRole('button', { name: /^B-1/ }).click();
  await page.getByRole('button', { name: 'Cancel this bill' }).click();
  await page.getByRole('button', { name: 'Cancel this bill' }).click();
  await expect(
    page.getByRole('button', { name: /^B-1.*Cancelled/ }),
  ).toBeVisible();
  await expect(page.getByText('waiting')).toHaveCount(0);
  await page.reload();
  await expect(
    page.getByRole('button', { name: /^B-1.*Cancelled/ }),
  ).toBeVisible();
});

test('without internet a bill waits on the phone, and then goes out once', async ({
  page,
  isMobile,
  context,
}) => {
  const shop = await openShop(page);
  await page.goto(`${shop}/bill`);
  await page.getByRole('button', { name: /^Bread/ }).click();
  await context.setOffline(true);
  const bill = await openBill(page, isMobile);
  await bill.getByRole('button', { name: 'Take payment' }).click();
  await bill.getByRole('button', { name: /^Pay in parts/ }).click();
  await bill.getByLabel('In cash, ₹').fill('30');
  await expect(bill.getByText('₹15 is left.')).toBeVisible();
  await bill.getByLabel('Find or add a customer').fill('Suresh');
  await bill.getByRole('button', { name: 'Add Suresh' }).click();
  await bill.getByRole('button', { name: 'Save payment' }).click();
  await expect(bill.getByText('Bill B-1, paid in parts')).toBeVisible();
  await bill.getByRole('button', { name: 'New bill' }).click();
  // The customer and the bill.
  await expect(
    page.getByText('2 waiting').filter({ visible: true }),
  ).toBeVisible();

  await context.setOffline(false);
  await expect(page.getByText('2 waiting')).toHaveCount(0);
  await page.goto(`${shop}/more/bills`);
  await expect(page.getByRole('button', { name: /^B-1/ })).toHaveCount(1);
  await page.getByRole('button', { name: /^B-1 · Suresh/ }).click();
  await expect(page.getByRole('dialog').getByText('₹15')).toBeVisible();
});

test('the camera reads a barcode, and a new one does not lose the bill', async ({
  page,
  isMobile,
}) => {
  const { image } = await writeBarcode('8901234567890', {
    format: 'EAN13',
    scale: 4,
  });
  const picture = Buffer.from(await image!.arrayBuffer()).toString('base64');
  // The camera of this computer is a drawing of the barcode.
  await page.addInitScript((data) => {
    navigator.mediaDevices.getUserMedia = async () => {
      const drawing = new Image();
      drawing.src = `data:image/png;base64,${data}`;
      await drawing.decode();
      const canvas = document.createElement('canvas');
      canvas.width = 1280;
      canvas.height = 960;
      const context = canvas.getContext('2d')!;
      setInterval(() => {
        context.fillStyle = 'white';
        context.fillRect(0, 0, 1280, 960);
        context.drawImage(drawing, 300, 350);
      }, 50);
      return canvas.captureStream();
    };
  }, picture);

  const shop = await openShop(page);
  await page.goto(`${shop}/bill`);
  await page.getByRole('button', { name: /^Bread/ }).click();
  await page.getByRole('button', { name: 'Scan' }).click();
  await expect(
    page.getByText('The code 8901234567890 is not in'),
  ).toBeVisible();
  await page.getByLabel('Name', { exact: true }).fill('Agarbatti');
  await page.getByLabel('Price in ₹').fill('15');
  await page.getByRole('button', { name: 'Save and put on the bill' }).click();
  // Now it is known, so the second scan adds one more.
  await page.getByRole('button', { name: 'Scan' }).click();
  const bill = await openBill(page, isMobile);
  await expect(bill.getByText('₹75')).toBeVisible();
});

test('a refused camera leaves typing', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () =>
      Promise.reject(new DOMException('', 'NotAllowedError'));
  });
  await page.goto(`${await openShop(page)}/items`);
  await page.getByRole('button', { name: 'Scan' }).click();
  await expect(page.getByText('can not use the camera')).toBeVisible();
  await page.getByLabel('Or type the number').fill('123456');
  await page.getByRole('button', { name: 'Use this number' }).click();
  await expect(page.getByLabel('Barcode', { exact: true })).toHaveValue(
    '123456',
  );
});

test('the logo and the name of the shop change everywhere', async ({
  page,
}) => {
  const shop = await openShop(page);
  await page.goto(`${shop}/more/settings`);
  const { image } = await writeBarcode('logo', { format: 'QRCode', scale: 8 });
  await page
    .getByLabel('Take or choose a photo')
    .first()
    .setInputFiles({
      name: 'logo.png',
      mimeType: 'image/png',
      buffer: Buffer.from(await image!.arrayBuffer()),
    });
  await expect(
    page.getByRole('button', { name: 'Remove the photo' }),
  ).toBeVisible();
  await page.getByLabel('Shop name').fill('Asha Supermarket');
  await page.getByRole('button', { name: 'Save', exact: true }).first().click();
  await page.waitForEvent('load');
  await page.goto(shop);
  await expect(
    page.getByText('Asha Supermarket').filter({ visible: true }),
  ).toHaveCount(1);
  await expect(page.locator('img').filter({ visible: true })).toHaveCount(1);
});

test('staff only sell: no items, costs or settings of the shop', async ({
  page,
}) => {
  await logInAs(page, shopA.staff);
  const answer = await page.request.get(
    `/api/shop/${shopA.shop}/phone?device=${crypto.randomUUID()}`,
  );
  expect((await answer.text()).toLowerCase()).not.toContain('cost');
  for (const path of ['/items', '/items/new', `/items/${shopA.milk}`]) {
    await page.goto(`/shop/${shopA.shop}${path}`);
    await expect(page).toHaveURL(`/shop/${shopA.shop}/bill`);
  }
  await page.goto(`/shop/${shopA.shop}/more/settings`);
  await expect(page.getByLabel('Your name')).toBeVisible();
  await expect(page.getByLabel('Shop name')).toHaveCount(0);
});

test('the server refuses strangers', async ({ page, request }) => {
  const url = `/api/shop/${shopA.shop}/phone?device=${crypto.randomUUID()}`;
  expect((await request.get(url)).status()).toBe(401);
  await logInAs(page, await newPerson());
  expect((await page.request.get(url)).status()).toBe(404);
  const sync = await page.request.post('/api/sync', {
    data: {
      shopId: shopA.shop,
      deviceId: shopA.device,
      operations: [],
    },
  });
  expect(sync.status()).toBe(404);
});

test('a practice bill is never sent', async ({ page, isMobile }) => {
  const shop = await openShop(page);
  // Opening the day may still be on its way, so this looks at what is sent.
  const sent: string[] = [];
  await page.route('**/api/sync', (route) => {
    const { operations } = route.request().postDataJSON() as {
      operations: { kind: string }[];
    };
    sent.push(...operations.map((operation) => operation.kind));
    return route.continue();
  });
  await page.goto(`${shop}/bill?practice=1`);
  await page.getByRole('button', { name: /^Milk 500 ml/ }).click();
  const bill = await openBill(page, isMobile);
  await bill.getByRole('button', { name: 'Take payment' }).click();
  await bill.getByRole('button', { name: /^Cash/ }).click();
  await bill.getByRole('button', { name: 'Cash received' }).click();
  await expect(bill.getByText('paid in cash')).toBeVisible();
  await page.goto(`${shop}/more/bills`);
  await expect(page.getByText('Your bills will be here.')).toBeVisible();
  expect(sent.filter((kind) => kind !== 'day.open')).toEqual([]);
});
