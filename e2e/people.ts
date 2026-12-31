import { expect, type Page } from '@playwright/test';
import { betterAuth } from 'better-auth';
import { testUtils } from 'better-auth/plugins';
import { authOptions } from '../server/auth';
import { createShop } from '../server/shops';

// The same login as in the app, plus helpers that log someone in without Google.
const auth = betterAuth({ ...authOptions(), plugins: [testUtils()] });

export async function logInAs(page: Page, userId: string) {
  const { test: helpers } = await auth.$context;
  const cookies = await helpers.getCookies({ userId, domain: 'localhost' });
  await page.context().addCookies(cookies);
}

export async function newPerson() {
  const { test: helpers } = await auth.$context;
  const { id } = await helpers.saveUser(
    helpers.createUser({
      name: 'Asha Rao',
      email: `${crypto.randomUUID()}@example.com`,
    }),
  );
  return id;
}

export async function newShop(userId: string, name: string, upiId = '') {
  const id = crypto.randomUUID();
  await createShop(
    { id: userId, name: 'Asha Rao' },
    {
      id,
      deviceId: crypto.randomUUID(),
      name,
      kind: 'kirana',
      phone: '9876543210',
      upiId,
      language: 'en',
    },
  );
  return id;
}

/** Slides the shutter up with its button, and writes down the cash. */
export async function openDay(page: Page, shop: string, cash: string) {
  await page.goto(`${shop}/open`);
  await page
    .getByRole('main')
    .getByRole('button', { name: 'Open shop' })
    .click();
  await page.getByLabel('Amount in ₹').fill(cash);
  await page.getByRole('button', { name: 'Start the day' }).click();
  await expect(page).not.toHaveURL(/open$/);
}
