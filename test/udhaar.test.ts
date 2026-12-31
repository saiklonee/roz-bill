import pg from 'pg';
import { afterAll, expect, test } from 'vitest';
import { shopA, shopB } from '../db/seed.ts';
import { shopDay } from '../lib/rules/shop-day.ts';
import { inShop, type Member } from '../server/db.ts';
import { closeDay, getDay } from '../server/days.ts';
import { runOperation } from '../server/operations.ts';
import { copyForPhone } from '../server/phone.ts';
import { listChanges, listOwing } from '../server/udhaar.ts';
import { ownerUrl } from './make-database.ts';

const database = new pg.Client(ownerUrl('rozbill_test'));
await database.connect();
afterAll(() => database.end());

const owner: Member = {
  userId: shopA.owner,
  shopId: shopA.shop,
  role: 'owner',
};
const staff: Member = { ...owner, userId: shopA.staff, role: 'staff' };
const other: Member = {
  userId: shopB.owner,
  shopId: shopB.shop,
  role: 'owner',
};

const send = (
  kind: string,
  content: object,
  member = owner,
  id: string = crypto.randomUUID(),
) =>
  runOperation(
    member,
    member.shopId === shopA.shop ? shopA.device : shopB.device,
    { id, kind, content },
  );

async function newCustomer(name: string) {
  const id = crypto.randomUUID();
  await send('customer.create', { id, name, phone: null });
  return id;
}

let count = 80_000;
/** Milk on udhaar. */
async function give(customerId: string, rupees: number, soldAt = '') {
  const id = crypto.randomUUID();
  const answer = await send('bill.create', {
    id,
    number: `A-${++count}`,
    soldAt: soldAt || new Date().toISOString(),
    lines: [
      {
        id: crypto.randomUUID(),
        itemId: shopA.milk,
        name: 'Milk 500 ml',
        unit: 'piece',
        pricePaise: rupees * 100,
        quantity: 1,
      },
    ],
    discountPaise: 0,
    totalPaise: rupees * 100,
    cashPaise: 0,
    upiPaise: 0,
    udhaarPaise: rupees * 100,
    customerId,
  });
  expect(answer).not.toHaveProperty('refused');
  return id;
}

const payment = (customerId: string, rupees: number, more: object = {}) => ({
  id: crypto.randomUUID(),
  customerId,
  amountPaise: rupees * 100,
  method: 'cash',
  at: new Date().toISOString(),
  ...more,
});

const balance = async (customerId: string) =>
  (await copyForPhone(owner, shopA.device)).customers.find(
    (one) => one.id === customerId,
  )!.owesPaise;

test('₹500 udhaar, ₹200 paid, a ₹100 bill cancelled: ₹200 is left', async () => {
  const customer = await newCustomer('Meena');
  await give(customer, 400);
  const small = await give(customer, 100);
  await send('udhaar.receive', payment(customer, 200));
  await send('bill.cancel', { billId: small });
  expect(await balance(customer)).toBe(20000);

  const changes = await listChanges(owner, customer);
  expect(changes.map(({ kind, amountPaise }) => [kind, amountPaise])).toEqual([
    ['cancelled', -10000],
    ['paid', -20000],
    ['given', 10000],
    ['given', 40000],
  ]);
  expect(changes[0]).toMatchObject({
    billId: small,
    billNumber: `A-${count}`,
    paymentId: null,
  });
  expect(changes[1]).toMatchObject({ billId: null, method: 'cash' });
});

test('every balance is the sum of its changes', async () => {
  const paid = await newCustomer('Arun');
  await give(paid, 75);
  await send('udhaar.receive', payment(paid, 75, { method: 'upi' }));
  const ahead = await newCustomer('Farida');
  await send('udhaar.receive', payment(ahead, 50));
  await newCustomer('Nobody yet');

  const { customers } = await copyForPhone(owner, shopA.device);
  expect(customers.length).toBeGreaterThan(3);
  for (const { id, owesPaise } of customers) {
    const changes = await listChanges(owner, id);
    expect(owesPaise).toBe(
      changes.reduce((sum, change) => sum + change.amountPaise, 0),
    );
  }
  expect(await balance(paid)).toBe(0);
  // More than the balance is money in advance.
  expect(await balance(ahead)).toBe(-5000);
});

test('who owes: the highest first, with the last payment, and nobody who owes nothing', async () => {
  const [low, high, done] = [
    await newCustomer('Low'),
    await newCustomer('High'),
    await newCustomer('Done'),
  ];
  await give(low, 9001);
  await give(high, 9005);
  await give(done, 9009);
  // The phone without internet sends the older payment last.
  for (const [day, rupees] of [
    ['2026-03-20', 1],
    ['2026-03-12', 2],
  ] as const) {
    await send(
      'udhaar.receive',
      payment(high, rupees, { at: `${day}T06:00:00.000Z` }),
    );
  }
  await send('udhaar.receive', payment(done, 9009));

  const owing = await listOwing(owner);
  expect(owing.slice(0, 2)).toEqual([
    {
      id: high,
      name: 'High',
      paise: 900200,
      lastPaidAt: '2026-03-20T06:00:00Z',
    },
    { id: low, name: 'Low', paise: 900100, lastPaidAt: null },
  ]);
  expect(owing.map((one) => one.id)).not.toContain(done);
  const amounts = owing.map((one) => one.paise);
  expect(amounts).toEqual(amounts.toSorted((a, b) => b - a));
});

test('only cash goes into the drawer of the day, and no sale is counted', async () => {
  const at = '2026-03-14T06:00:00.000Z';
  const customer = await newCustomer('Drawer');
  await give(customer, 300, at);
  await send('udhaar.receive', payment(customer, 100, { at }));
  await send('udhaar.receive', payment(customer, 50, { at, method: 'upi' }));
  expect(await getDay(owner, '2026-03-14')).toMatchObject({
    salesPaise: 30000,
    paidPaise: { cash: 0, upi: 0, udhaar: 30000 },
    drawer: { udhaarPaise: 10000, expectedPaise: 10000 },
  });
});

test('udhaar cash that the server hears of after the count belongs to that count', async () => {
  const at = '2026-03-16T06:00:00.000Z';
  const customer = await newCustomer('Late');
  await give(customer, 300, at);
  const closed = await closeDay(owner, {
    shopDay: '2026-03-16',
    countedPaise: 10000,
  });
  expect(closed.count).toMatchObject({ expectedPaise: 0 });
  await send('udhaar.receive', payment(customer, 100, { at }));
  expect((await getDay(owner, '2026-03-16')).count).toMatchObject({
    countedPaise: 10000,
    expectedPaise: 10000,
  });
});

test('the same payment sent twice counts once', async () => {
  const customer = await newCustomer('Twice');
  await give(customer, 100);
  const id = crypto.randomUUID();
  const content = payment(customer, 40);
  const answers = await Promise.all(
    Array.from({ length: 5 }, () => send('udhaar.receive', content, owner, id)),
  );
  expect(answers).toEqual(Array(5).fill({ id }));
  expect(await balance(customer)).toBe(6000);
  expect(
    await send('udhaar.receive', { ...content, amountPaise: 1 }, owner, id),
  ).toEqual({ id, refused: 'differentContent' });
});

test('staff can take a payment and add a missing number', async () => {
  const customer = await newCustomer('With staff');
  await give(customer, 100);
  const phone = '9000000044';
  for (const answer of [
    await send('udhaar.receive', payment(customer, 30), staff),
    await send('customer.phone', { customerId: customer, phone }, staff),
  ]) {
    expect(answer).not.toHaveProperty('refused');
  }
  const { customers } = await copyForPhone(owner, shopA.device);
  expect(customers.find((one) => one.id === customer)).toMatchObject({
    phone,
    owesPaise: 7000,
  });
});

test('nothing, less than nothing and a wrong date are refused', async () => {
  for (const [more, refused] of [
    [{ amountPaise: 0 }, 'wrongForm'],
    [{ amountPaise: -100 }, 'wrongForm'],
    [{ amountPaise: 10.5 }, 'wrongForm'],
    [{ method: 'card' }, 'wrongForm'],
    [{ at: '2099-01-01T00:00:00.000Z' }, 'wrongTime'],
  ] as const) {
    expect(
      await send('udhaar.receive', payment(shopA.customer, 1, more)),
    ).toMatchObject({ refused });
  }
});

test('another shop can not see or change a customer', async () => {
  const before = await balance(shopA.customer);
  const phone = '9000000055';
  for (const answer of [
    await send('udhaar.receive', payment(shopA.customer, 1), other),
    await send('customer.phone', { customerId: shopA.customer, phone }, other),
  ]) {
    expect(answer).toMatchObject({ refused: 'unknownCustomer' });
  }
  expect(await balance(shopA.customer)).toBe(before);
  expect(await listChanges(other, shopA.customer)).toEqual([]);
  expect((await listOwing(other)).map((one) => one.id)).not.toContain(
    shopA.customer,
  );
});

test('a change can not be edited or deleted, not even by the app', async () => {
  for (const sql of [
    'update udhaar_entries set amount_paise = 1',
    'delete from udhaar_entries',
    'update payments set amount_paise = 1',
  ]) {
    await expect(inShop(owner, (client) => client.query(sql))).rejects.toThrow(
      /permission denied/,
    );
  }
});

test('the day of a payment is the day it was made', async () => {
  const customer = await newCustomer('Night');
  const content = payment(customer, 10, { at: '2026-03-18T19:00:00.000Z' });
  await send('udhaar.receive', content);
  const { rows } = await database.query(
    `select to_char(shop_day, 'YYYY-MM-DD') as day from payments where id = $1`,
    [content.id],
  );
  // 00:30 on 19 March in India.
  expect(rows).toEqual([{ day: '2026-03-18' }]);
  expect(shopDay(new Date(content.at))).toBe('2026-03-18');
});
