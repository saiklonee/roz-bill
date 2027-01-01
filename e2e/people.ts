import { expect, type Page } from '@playwright/test';
import { betterAuth } from 'better-auth';
import { testUtils } from 'better-auth/plugins';
import pg from 'pg';
import { authOptions } from '../server/auth';
import type { Member } from '../server/db';
import { runOperation } from '../server/operations';
import { copyForPhone } from '../server/phone';
import { createShop } from '../server/shops';
import { ownerUrl } from '../test/make-database';

// The same login as in the app, plus helpers that log someone in without Google.
const auth = betterAuth({ ...authOptions(), plugins: [testUtils()] });

export async function logInAs(page: Page, userId: string) {
  const { test: helpers } = await auth.$context;
  const cookies = await helpers.getCookies({ userId, domain: 'localhost' });
  await page.context().addCookies(cookies);
}

/** A demo shop of its own for this browser. Gives the address of the shop. */
export async function openDemo(page: Page) {
  await page.goto('/demo');
  await page.waitForURL(/\/shop\/[0-9a-f-]{36}$/);
  return new URL(page.url()).pathname;
}

export async function newPerson(email = `${crypto.randomUUID()}@example.com`) {
  const { test: helpers } = await auth.$context;
  const { id } = await helpers.saveUser(
    helpers.createUser({
      name: 'Asha Rao',
      email,
      emailVerified: true,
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

/** Someone who works in this shop, without the invite. */
export async function newStaff(shopId: string) {
  const id = await newPerson();
  await sql(
    `insert into shop_members (shop_id, user_id, role, name, language)
     values ($1, $2, 'staff', 'Ravi', 'en')`,
    [shopId, id],
  );
  return id;
}

/** As the owner of the database, for what no page can do. */
export async function sql(text: string, values: unknown[]) {
  const client = new pg.Client(ownerUrl('rozbill_e2e'));
  await client.connect();
  try {
    return (await client.query(text, values)).rows;
  } finally {
    await client.end();
  }
}

/** A shop where Suresh took rice for this much, on udhaar, and has no phone number yet. */
export async function udhaarShop(page: Page, rupees: number) {
  const userId = await newPerson();
  const shopId = await newShop(userId, 'Asha Stores');
  const member: Member = { userId, shopId, role: 'owner' };
  const deviceId = crypto.randomUUID();
  const { letter } = await copyForPhone(member, deviceId);
  const [itemId, customerId] = [crypto.randomUUID(), crypto.randomUUID()];
  const pricePaise = rupees * 100;
  for (const [kind, content] of [
    [
      'item.quick_add',
      { id: itemId, name: 'Rice', barcode: null, unit: 'piece', pricePaise },
    ],
    ['customer.create', { id: customerId, name: 'Suresh', phone: null }],
    [
      'bill.create',
      {
        id: crypto.randomUUID(),
        number: `${letter}-1`,
        soldAt: new Date().toISOString(),
        lines: [
          {
            id: crypto.randomUUID(),
            itemId,
            name: 'Rice',
            unit: 'piece',
            pricePaise,
            quantity: 1,
          },
        ],
        discountPaise: 0,
        totalPaise: pricePaise,
        cashPaise: 0,
        upiPaise: 0,
        udhaarPaise: pricePaise,
        customerId,
      },
    ],
  ] as const) {
    const id = crypto.randomUUID();
    const answer = await runOperation(member, deviceId, { id, kind, content });
    if (answer.refused) throw new Error(`${kind}: ${answer.refused}`);
  }
  await logInAs(page, userId);
  return { shopId, shop: `/shop/${shopId}`, customerId, member, deviceId };
}
