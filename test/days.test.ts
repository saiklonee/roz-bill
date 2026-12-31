import pg from 'pg';
import { afterAll, expect, test } from 'vitest';
import { shopA, shopB } from '../db/seed.ts';
import type { NewBill } from '../lib/operations.ts';
import { shopDay } from '../lib/rules/shop-day.ts';
import type { Member } from '../server/db.ts';
import {
  closeDay,
  getDay,
  getNow,
  listDays,
  quietPhones,
} from '../server/days.ts';
import { findItem } from '../server/items.ts';
import { runOperation } from '../server/operations.ts';
import { copyForPhone } from '../server/phone.ts';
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

const send = (kind: string, content: object, member = owner) =>
  runOperation(member, shopA.device, {
    id: crypto.randomUUID(),
    kind,
    content,
  });

let count = 50_000;
/** Milk for ₹30 a packet, and it costs ₹27. */
async function sell(
  soldAt: string,
  quantity: number,
  paid: Partial<NewBill> = {},
) {
  const total = quantity * 3000;
  const bill: NewBill = {
    id: crypto.randomUUID(),
    number: `A-${++count}`,
    soldAt,
    lines: [
      {
        id: crypto.randomUUID(),
        itemId: shopA.milk,
        name: 'Milk 500 ml',
        unit: 'piece',
        pricePaise: 3000,
        quantity,
      },
    ],
    discountPaise: 0,
    totalPaise: total,
    cashPaise: Object.keys(paid).length ? 0 : total,
    upiPaise: 0,
    udhaarPaise: 0,
    customerId: null,
    ...paid,
  };
  expect(await send('bill.create', bill)).not.toHaveProperty('refused');
  return bill;
}

const open = (openedAt: string, openingPaise: number, member = owner) =>
  send('day.open', { openedAt, openingPaise }, member);
const move = (at: string, direction: string, amountPaise: number, by = owner) =>
  send(
    'cash.move',
    {
      id: crypto.randomUUID(),
      direction,
      reason: 'supplier',
      note: null,
      amountPaise,
      at,
    },
    by,
  );

test('all lines of a day, as in the plan', async () => {
  const at = '2026-03-02T06:00:00.000Z';
  expect(await open(at, 50000, staff)).not.toHaveProperty('refused');
  await sell(at, 10, { cashPaise: 30000 });
  await sell(at, 10, { upiPaise: 30000 });
  await sell(at, 5, { udhaarPaise: 15000, customerId: shopA.customer });
  await database.query(
    `insert into payments (shop_id, kind, method, amount_paise, customer_id, shop_day)
     values ($1, 'udhaar', 'cash', 10000, $2, '2026-03-02')`,
    [shopA.shop, shopA.customer],
  );
  await move(at, 'out', 40000);
  await move(at, 'in', 5000);

  const day = await getDay(owner, '2026-03-02');
  expect(day).toMatchObject({
    salesPaise: 75000,
    billCount: 3,
    // 25 packets, ₹3 on each.
    profitPaise: 7500,
    withoutCost: 0,
    paidPaise: { cash: 30000, upi: 30000, udhaar: 15000 },
    // 500 + 300 + 100 + 50 - 400
    drawer: { expectedPaise: 55000 },
    count: null,
  });
  expect(day.best).toMatchObject([{ name: 'Milk 500 ml', quantity: 25 }]);
});

test('the first opening counts, and a bill at 00:30 belongs to the day before', async () => {
  await open('2026-03-04T02:00:00.000Z', 10000);
  await open('2026-03-04T05:00:00.000Z', 99900);
  // 00:30 on 5 March in India.
  await sell('2026-03-04T19:00:00.000Z', 1);
  expect(await getDay(owner, '2026-03-04')).toMatchObject({
    billCount: 1,
    drawer: { openingPaise: 10000, expectedPaise: 13000 },
  });
  expect((await getDay(owner, '2026-03-05')).billCount).toBe(0);
});

test('a cancelled cash bill lowers the expected cash of the day it is cancelled', async () => {
  const today = shopDay(new Date());
  const before = await getDay(owner, today);
  const bill = await sell(new Date().toISOString(), 2);
  const sold = await getDay(owner, today);
  expect(sold.drawer.expectedPaise).toBe(before.drawer.expectedPaise + 6000);
  await send('bill.cancel', { billId: bill.id });
  const after = await getDay(owner, today);
  expect(after.drawer.expectedPaise).toBe(before.drawer.expectedPaise);
  expect(after.salesPaise).toBe(before.salesPaise);
  expect(after.profitPaise).toBe(before.profitPaise);
});

test('every count stays, the newest counts, and a late bill changes the difference', async () => {
  const at = '2026-03-06T06:00:00.000Z';
  await open(at, 10000);
  await sell(at, 2);
  await closeDay(owner, { shopDay: '2026-03-06', countedPaise: 11000 });
  const closed = await closeDay(owner, {
    shopDay: '2026-03-06',
    countedPaise: 19000,
  });
  // ₹30 too much, because a bill of another phone is still missing.
  expect(closed.count).toEqual({
    countedPaise: 19000,
    expectedPaise: 16000,
    lateBills: 0,
  });
  await sell(at, 1);
  const { count, salesPaise } = await getDay(owner, '2026-03-06');
  expect(salesPaise).toBe(9000);
  expect(count).toEqual({
    countedPaise: 19000,
    expectedPaise: 19000,
    lateBills: 1,
  });
  const line = (await listDays(owner)).find(
    (one) => one.shopDay === '2026-03-06',
  );
  expect(line).toEqual({
    shopDay: '2026-03-06',
    salesPaise: 9000,
    billCount: 2,
    count,
  });
  const { rows } = await database.query(
    `select counted_paise from day_closes where shop_day = '2026-03-06' order by created_at`,
  );
  expect(rows.map((row) => row.counted_paise)).toEqual([11000, 19000]);
});

test('an item without a cost is left out of the profit', async () => {
  const itemId = crypto.randomUUID();
  await send('item.quick_add', {
    id: itemId,
    name: 'New biscuits',
    barcode: null,
    unit: 'piece',
    pricePaise: 1000,
  });
  const at = '2026-03-08T06:00:00.000Z';
  const milk = (await sell(at, 1)).lines[0]!;
  await sell(at, 1, {
    lines: [
      { ...milk, id: crypto.randomUUID() },
      {
        ...milk,
        id: crypto.randomUUID(),
        itemId,
        name: 'New biscuits',
        pricePaise: 1000,
      },
    ],
    discountPaise: 100,
    totalPaise: 3900,
    cashPaise: 3900,
  });
  expect(await getDay(owner, '2026-03-08')).toMatchObject({
    profitPaise: 300 + 300 - 100,
    withoutCost: 1,
  });
});

test('staff can open the shop, but get no numbers and move no cash', async () => {
  expect(() => getDay(staff, '2026-03-02')).toThrow();
  await expect(getNow(staff)).rejects.toThrow();
  expect(() => listDays(staff)).toThrow();
  expect(() => quietPhones(staff)).toThrow();
  expect(() =>
    closeDay(staff, { shopDay: '2026-03-02', countedPaise: 1 }),
  ).toThrow();
  expect(
    await move('2026-03-02T06:00:00.000Z', 'out', 100, staff),
  ).toMatchObject({ refused: 'ownerOnly' });
});

test('another shop sees nothing of these days', async () => {
  const other: Member = {
    userId: shopB.owner,
    shopId: shopB.shop,
    role: 'owner',
  };
  expect(await getDay(other, '2026-03-02')).toMatchObject({
    openedAt: null,
    salesPaise: 0,
    billCount: 0,
    profitPaise: null,
    drawer: { expectedPaise: 0, moves: [] },
    best: [],
    latest: [],
  });
});

test('the phone learns that the shop is open, and then closed', async () => {
  const now = new Date().toISOString();
  const today = shopDay(new Date());
  await open(now, 0);
  const day = async () => (await copyForPhone(owner, shopA.device)).day;
  expect(await day()).toMatchObject({ shopDay: today, isClosed: false });
  await closeDay(owner, { shopDay: today, countedPaise: 0 });
  expect(await day()).toMatchObject({ shopDay: today, isClosed: true });
});

test('only phones that were not seen for a while are named', async () => {
  const seen = (ago: string) =>
    database.query(
      `update devices set last_seen_at = now() - $2::interval where id = $1`,
      [shopA.device, ago],
    );
  const names = async () =>
    (await quietPhones(owner)).filter((phone) => phone.letter === 'A').length;
  await seen('1 minute');
  expect(await names()).toBe(0);
  await seen('1 hour');
  expect(await names()).toBe(1);
  await seen('10 days');
  expect(await names()).toBe(0);
});

test('an id with other content is refused, and nothing changes', async () => {
  const at = '2026-03-10T06:00:00.000Z';
  const id = crypto.randomUUID();
  const sent = {
    id,
    kind: 'day.open',
    content: { openedAt: at, openingPaise: 100 },
  };
  expect(await runOperation(owner, shopA.device, sent)).toEqual({ id });
  expect(await runOperation(owner, shopA.device, sent)).toEqual({ id });
  const other = { ...sent, content: { openedAt: at, openingPaise: 200 } };
  expect(await runOperation(owner, shopA.device, other)).toEqual({
    id,
    refused: 'differentContent',
  });
  // Another shop can not see the id, and still can not use it.
  const stranger: Member = {
    userId: shopB.owner,
    shopId: shopB.shop,
    role: 'owner',
  };
  expect(await runOperation(stranger, shopB.device, sent)).toEqual({
    id,
    refused: 'differentContent',
  });
});

test('two phones sell the last piece: two bills, and the stock is one below zero', async () => {
  const left = (await findItem(owner, shopA.milk))!.item.left;
  await database.query(
    `insert into stock_movements (shop_id, item_id, kind, quantity)
     values ($1, $2, 'correction', $3)`,
    [shopA.shop, shopA.milk, 1 - left],
  );
  const now = new Date().toISOString();
  await Promise.all([sell(now, 1), sell(now, 1)]);
  expect((await findItem(owner, shopA.milk))!.item.left).toBe(-1);
  expect((await getNow(owner)).low[0]).toMatchObject({
    id: shopA.milk,
    left: -1,
  });
});
