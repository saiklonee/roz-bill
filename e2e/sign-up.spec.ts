import { expect, test, type Page } from '@playwright/test';
import { betterAuth } from 'better-auth';
import { testUtils } from 'better-auth/plugins';
import { shopA, shopB } from '../db/seed';
import { authOptions } from '../server/auth';
import { createShop } from '../server/shops';

// The same login as in the app, plus helpers that log someone in without Google.
const auth = betterAuth({ ...authOptions(), plugins: [testUtils()] });

async function logInAs(page: Page, userId: string) {
  const { test: helpers } = await auth.$context;
  const cookies = await helpers.getCookies({ userId, domain: 'localhost' });
  await page.context().addCookies(cookies);
}

async function newPerson() {
  const { test: helpers } = await auth.$context;
  const { id } = await helpers.saveUser(
    helpers.createUser({
      name: 'Asha Rao',
      email: `${crypto.randomUUID()}@example.com`,
    }),
  );
  return id;
}

const next = (page: Page) => page.getByRole('button', { name: 'Next' }).click();

test('a new person makes a shop, and coming back opens it', async ({
  page,
}) => {
  await logInAs(page, await newPerson());
  await page.goto('/');
  await expect(page).toHaveURL('/start');
  await page.getByRole('button', { name: 'English' }).click();

  await next(page);
  await expect(page.getByText('Write the name of your shop.')).toBeVisible();
  await page.getByLabel('Shop name').fill('Asha Stores');
  await next(page);
  await page.getByRole('button', { name: 'Dairy' }).click();
  await page.getByLabel('Phone number').fill('12345');
  await next(page);
  await expect(page.getByText('Write the 10 digits')).toBeVisible();

  // Leaving halfway: the same question, with what was typed.
  await page.goto('about:blank');
  await page.goto('/');
  await expect(page.getByLabel('Phone number')).toHaveValue('12345');
  await page.getByLabel('Phone number').fill('+91 98765 43210');
  await next(page);

  await page.getByLabel('UPI ID').fill('wrong');
  await page.getByRole('button', { name: 'Create shop' }).click();
  await expect(page.getByText('A UPI ID looks like')).toBeVisible();
  await page.getByLabel('UPI ID').fill('');
  await page.getByRole('button', { name: 'Create shop' }).click();
  await expect(
    page.getByRole('heading', { name: 'Your shop is ready' }),
  ).toBeVisible();

  await page.getByRole('link', { name: 'Open my shop' }).click();
  await expect(
    page.getByText('Asha Stores').filter({ visible: true }),
  ).toHaveCount(1);
  await page.goto('/');
  await expect(page).toHaveURL(/\/shop\/[0-9a-f-]{36}$/);
});

test('the shop speaks the language that was chosen', async ({ page }) => {
  const person = await newPerson();
  await logInAs(page, person);
  await page.goto('/start');
  await page.getByRole('button', { name: 'हिन्दी' }).click();
  await expect(page.getByRole('heading')).toHaveText(/[\u0900-\u097f]/);
  await page.reload();
  await expect(page.getByRole('heading')).toHaveText(/[\u0900-\u097f]/);
});

test('the shop of someone else is "not found"', async ({ page }) => {
  await logInAs(page, shopA.owner);
  for (const id of [shopB.shop, crypto.randomUUID(), 'anything']) {
    for (const path of ['', '/bill', '/more']) {
      await page.goto(`/shop/${id}${path}`);
      await expect(
        page.getByRole('heading', { name: 'Not found' }),
      ).toBeVisible();
      await expect(page.getByText('Lata Dairy')).toHaveCount(0);
    }
  }
});

test('without a login, a shop asks for one', async ({ page }) => {
  await page.goto(`/shop/${shopA.shop}`);
  await expect(page).toHaveURL('/login');
  await page.goto('/start');
  await expect(page).toHaveURL('/login');
});

test('staff land on the bill page, not on sales and profit', async ({
  page,
}) => {
  await logInAs(page, shopA.staff);
  await page.goto('/');
  await expect(page).toHaveURL(`/shop/${shopA.shop}/bill`);
});

test('someone with two shops can switch', async ({ page }) => {
  const id = await newPerson();
  for (const name of ['First Shop', 'Second Shop']) {
    await createShop(
      { id, name: 'Asha Rao' },
      {
        id: crypto.randomUUID(),
        deviceId: crypto.randomUUID(),
        name,
        kind: 'kirana',
        phone: '9876543210',
        upiId: '',
        language: 'en',
      },
    );
  }
  await logInAs(page, id);
  await page.goto('/');
  await page.getByRole('button', { name: /First Shop/ }).click();
  await page.getByRole('link', { name: /Second Shop/ }).click();
  await expect(page.getByRole('button', { name: /Second Shop/ })).toBeVisible();
});

test('logging out ends the login', async ({ page }) => {
  const id = await newPerson();
  await logInAs(page, id);
  await page.goto('/start');
  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page.getByRole('link', { name: 'Start my shop' })).toBeVisible();
  await page.goto('/start');
  await expect(page).toHaveURL('/login');
});

test('the login asks Google only for name and email', async ({ page }) => {
  await page.route('https://accounts.google.com/**', (route) =>
    route.fulfill({ body: 'Google' }),
  );
  await page.goto('/');
  await page.getByRole('link', { name: 'Start my shop' }).click();
  await page.getByRole('button', { name: 'Continue with Google' }).click();
  await page.waitForURL('https://accounts.google.com/**');
  const asked = new URL(page.url()).searchParams;
  expect(asked.get('scope')!.split(' ').sort()).toEqual([
    'email',
    'openid',
    'profile',
  ]);
  expect(asked.get('redirect_uri')).toBe(
    'http://localhost:3100/api/auth/callback/google',
  );
});
