import { expect, test } from '@playwright/test';
import { logInAs, newPerson, newShop, openDemo } from './people';

test('the sample bill goes into the stock after a check, and only once', async ({
  page,
}) => {
  const shop = await openDemo(page);
  const main = page.getByRole('main');
  await page.goto(`${shop}/items`);
  await main.getByRole('link', { name: 'Photo of supplier bill' }).click();
  await page.getByRole('button', { name: 'Use the sample bill' }).click();

  await expect(page.getByText('3 lines to check')).toBeVisible();
  // The sum does not fit, so the app says so, although the model was sure.
  const noodles = page.getByRole('listitem', { name: 'Line 4' });
  await expect(noodles).toContainText('this makes ₹150');
  await noodles.getByLabel('Cost of 1').fill('15');
  await expect(noodles).not.toContainText('Please check');

  // A new item needs a price first.
  await page.getByRole('button', { name: 'Add to stock' }).click();
  await expect(page.getByText('Line 5 is not complete')).toBeVisible();
  const oil = page.getByRole('listitem', { name: 'Line 5' });
  await oil.getByLabel('You sell it for, in ₹').fill('95');

  // Leave one line out.
  const sugar = page.getByRole('listitem', { name: 'Line 2' });
  await sugar.getByRole('button').click();
  await page.getByRole('button', { name: 'Do not add this line' }).click();
  await expect(sugar).toContainText('Not added');

  const address = page.url();
  await page.getByRole('button', { name: 'Add to stock' }).click();
  await page.waitForURL(/\/items$/);
  await main.getByRole('link', { name: /Mustard oil/ }).click();
  await expect(main).toContainText('4 left');

  await page.goto(address);
  await expect(page.getByText('in your stock already')).toBeVisible();

  // The same paper again gives a warning.
  await page.goto(`${shop}/items/photo`);
  await page.getByRole('button', { name: 'Use the sample bill' }).click();
  await expect(page.getByText('counts the stock twice')).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Add it again' }),
  ).toBeVisible();
});

test('without a key for the AI there is no button, and no answer', async ({
  page,
}) => {
  const userId = await newPerson();
  const shopId = await newShop(userId, 'Asha Stores');
  await logInAs(page, userId);
  await page.goto(`/shop/${shopId}/items`);
  await expect(
    page.getByRole('main').getByRole('link', { name: 'Add item' }),
  ).toBeVisible();
  await expect(page.getByText('Photo of supplier bill')).toHaveCount(0);
  const answer = await page.request.post(
    `/api/shop/${shopId}/supplier-bills?id=${crypto.randomUUID()}`,
    { data: Buffer.from('x') },
  );
  expect(answer.status()).toBe(503);
});
