import { expect, test, type Page } from '@playwright/test';
import { copyForPhone } from '../server/phone';
import { logInAs, newStaff, openDay, udhaarShop } from './people';

async function pay(page: Page, amount: string, way = 'Cash') {
  await page.getByRole('button', { name: 'Payment received' }).click();
  const window = page.getByRole('dialog');
  await window.getByLabel('Amount in ₹').fill(amount);
  await window.getByText(way, { exact: true }).click();
  await window.getByRole('button', { name: 'Save payment' }).click();
}

const nothingWaits = (page: Page) =>
  expect(page.getByText(/waiting$/)).toHaveCount(0);

test('a part is paid, then too much after a question, and the cash is in the drawer', async ({
  page,
}) => {
  const { shop } = await udhaarShop(page, 500);
  await openDay(page, shop, '100');
  await page.goto(`${shop}/udhaar`);
  await expect(page.getByText('₹500 from 1 customer')).toBeVisible();
  await page.getByLabel('Find a customer').fill('nobody');
  await expect(page.getByText('No customer with that name.')).toBeVisible();
  await page.getByLabel('Find a customer').fill('sur');
  await page.getByRole('link', { name: /^Suresh/ }).click();

  await page.getByRole('button', { name: 'Payment received' }).click();
  await page.getByRole('button', { name: 'Save payment' }).click();
  await expect(page.getByText('Write an amount, such as 500.')).toBeVisible();
  await page.getByRole('button', { name: 'Close', exact: true }).click();

  await pay(page, '200');
  const main = page.getByRole('main');
  await expect(main.getByText('₹300', { exact: true })).toBeVisible();
  await expect(main.getByText('− ₹200')).toBeVisible();
  await expect(main.getByText('+ ₹500')).toBeVisible();

  await pay(page, '350', 'UPI');
  const question = page.getByRole('dialog', {
    name: '₹50 more than the udhaar. Keep it?',
  });
  await question.getByRole('button', { name: 'Change the amount' }).click();
  await expect(page.getByLabel('Amount in ₹')).toHaveValue('350');
  await expect(main.getByText('₹300', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Save payment' }).click();
  await question.getByRole('button', { name: /^Yes, keep ₹50/ }).click();
  await expect(main.getByText('₹50 in advance')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Send reminder' })).toHaveCount(
    0,
  );
  await nothingWaits(page);

  await page.goto(`${shop}/udhaar`);
  await expect(page.getByText('Nobody owes you anything.')).toBeVisible();
  await expect(page.getByText('₹50 in advance')).toBeVisible();
  // ₹100 from the morning and ₹200 of udhaar. The UPI money is not in the drawer.
  await page.goto(shop);
  await expect(page.getByText('Udhaar paid back')).toBeVisible();
  await expect(page.getByText('₹300', { exact: true })).toBeVisible();
});

test('a payment without internet, the page opened again, and it arrives once', async ({
  page,
  context,
}) => {
  const { shop, customerId, member, deviceId } = await udhaarShop(page, 500);
  const onServer = async () =>
    (await copyForPhone(member, deviceId)).customers[0]!.owesPaise;
  await page.goto(`${shop}/udhaar/${customerId}`);
  const main = page.getByRole('main');
  await expect(main.getByText('₹500', { exact: true })).toBeVisible();
  await page.evaluate(async () => void (await navigator.serviceWorker.ready));
  await context.setOffline(true);
  await pay(page, '200');
  await expect(main.getByText('₹300', { exact: true })).toBeVisible();

  await page.goto(`${shop}/udhaar`);
  await expect(page.getByText('₹300 from 1 customer')).toBeVisible();
  await page.getByRole('link', { name: /^Suresh/ }).click();
  await expect(main.getByText('− ₹200')).toBeVisible();
  await expect(main.getByText(/^Without internet you only see/)).toBeVisible();
  expect(await onServer()).toBe(50000);

  await context.setOffline(false);
  await nothingWaits(page);
  await expect(main.getByText('+ ₹500')).toBeVisible();
  await expect(main.getByText('− ₹200')).toHaveCount(1);
  expect(await onServer()).toBe(30000);
});

test('a reminder: the missing number first, then the text to read', async ({
  page,
}) => {
  const { shop, customerId } = await udhaarShop(page, 500);
  await page.goto(`${shop}/udhaar/${customerId}`);
  await page.getByRole('button', { name: 'Send reminder' }).click();
  const window = page.getByRole('dialog');
  await window.getByLabel('Phone number of Suresh').fill('12');
  await window.getByRole('button', { name: 'Save' }).click();
  await expect(window.getByText(/^Write the 10 digits/)).toBeVisible();
  await window.getByLabel('Phone number of Suresh').fill('90000 00077');
  await window.getByRole('button', { name: 'Save' }).click();
  await expect(
    window.getByText(/^Namaste Suresh, your udhaar at Asha Stores is ₹500/),
  ).toBeVisible();
  const address = new URL(
    (await window
      .getByRole('link', { name: 'Open WhatsApp' })
      .getAttribute('href'))!,
  );
  expect(address.origin + address.pathname).toBe('https://wa.me/919000000077');
  expect(address.searchParams.get('text')).toContain('₹500');
  await nothingWaits(page);
  await page.reload();
  await expect(page.getByText('9000000077')).toBeVisible();
});

test('a change opens its bill, and a cancelled bill lowers the balance', async ({
  page,
}) => {
  const { shop, customerId } = await udhaarShop(page, 500);
  await page.goto(`${shop}/udhaar/${customerId}`);
  await page.getByRole('button', { name: /^Bill \w+-1/ }).click();
  const window = page.getByRole('dialog');
  await expect(window.getByText('Rice')).toBeVisible();
  await window.getByRole('button', { name: 'Cancel this bill' }).click();
  await window.getByRole('button', { name: 'Cancel this bill' }).click();
  const main = page.getByRole('main');
  await expect(main.getByText('− ₹500')).toBeVisible();
  await expect(main.getByText('₹0', { exact: true })).toBeVisible();
});

test('staff can take a payment', async ({ page }) => {
  const { shop, shopId } = await udhaarShop(page, 500);
  await logInAs(page, await newStaff(shopId));
  await page.goto(`${shop}/bill`);
  await page
    .getByRole('link', { name: 'Udhaar' })
    .filter({ visible: true })
    .click();
  await page.getByRole('link', { name: /^Suresh/ }).click();
  await pay(page, '500');
  await expect(
    page.getByRole('main').getByText('₹0', { exact: true }),
  ).toBeVisible();
  await nothingWaits(page);
});

test('the demo shop has an udhaar book too', async ({ page }) => {
  await page.goto('/shop/demo/udhaar');
  await page.getByRole('link', { name: /^Suresh/ }).click();
  await pay(page, '250');
  await expect(
    page.getByRole('main').getByText('₹1,000', { exact: true }),
  ).toBeVisible();
});
