import pg from 'pg';
import { afterAll, expect, test } from 'vitest';
import { shopA, shopB } from '../db/seed.ts';
import type { NewBill } from '../lib/operations.ts';
import { listBills } from '../server/bills.ts';
import type { Member } from '../server/db.ts';
import { findItem, saveItem } from '../server/items.ts';
import { runOperation } from '../server/operations.ts';
import { copyForPhone, ownsDevice } from '../server/phone.ts';
import { ownerUrl } from './make-database.ts';

const database = new pg.Client(ownerUrl('rozbill_test'));
await database.connect();
afterAll(() => database.end());

const ownerA: Member = {
  userId: shopA.owner,
  shopId: shopA.shop,
  role: 'owner',
};
const staffA: Member = { ...ownerA, userId: shopA.staff, role: 'staff' };

let count = 100;
/** Two milk for ₹60, paid in cash. */
const milkBill = (changes: Partial<NewBill> = {}): NewBill => ({
  id: crypto.randomUUID(),
  number: `A-${++count}`,
  soldAt: new Date().toISOString(),
  lines: [
    {
      id: crypto.randomUUID(),
      itemId: shopA.milk,
      name: 'Milk 500 ml',
      unit: 'piece',
      pricePaise: 3000,
      quantity: 2,
    },
  ],
  discountPaise: 0,
  totalPaise: 6000,
  cashPaise: 6000,
  upiPaise: 0,
  udhaarPaise: 0,
  customerId: null,
  ...changes,
});

const send = (kind: string, content: object, member = ownerA) =>
  runOperation(member, shopA.device, {
    id: crypto.randomUUID(),
    kind,
    content,
  });

const milkLeft = async () => (await findItem(ownerA, shopA.milk))!.item.left;
const rows = async (table: string, billId: string) =>
  (
    await database.query(
      `select * from ${table} where ${table === 'bills' ? 'id' : 'bill_id'} = $1`,
      [billId],
    )
  ).rows;

test('a bill takes the stock down and saves the payment and the cost', async () => {
  const before = await milkLeft();
  const bill = milkBill();
  expect(await send('bill.create', bill, staffA)).not.toHaveProperty('refused');
  expect(await milkLeft()).toBe(before - 2);
  expect(await rows('payments', bill.id)).toMatchObject([
    { kind: 'bill', method: 'cash', amount_paise: 6000 },
  ]);
  const costs = await database.query(
    'select cost_paise from bill_item_costs where bill_item_id = $1',
    [bill.lines[0]!.id],
  );
  expect(costs.rows).toEqual([{ cost_paise: 2700 }]);
});

test('₹200 cash and ₹100 udhaar on one bill of ₹300', async () => {
  const line = milkBill().lines[0]!;
  const bill = milkBill({
    lines: [{ ...line, quantity: 10 }],
    totalPaise: 30000,
    cashPaise: 20000,
    udhaarPaise: 10000,
    customerId: shopA.customer,
  });
  expect(await send('bill.create', bill)).not.toHaveProperty('refused');
  expect(await rows('payments', bill.id)).toMatchObject([
    { amount_paise: 20000 },
  ]);
  expect(await rows('udhaar_entries', bill.id)).toMatchObject([
    { kind: 'given', amount_paise: 10000 },
  ]);
});

test.each<[string, Partial<NewBill>, string]>([
  ['a wrong total', { totalPaise: 5900, cashPaise: 5900 }, 'wrongTotal'],
  ['payments that are not the total', { cashPaise: 5000 }, 'wrongTotal'],
  ['a discount larger than the bill', { discountPaise: 7000 }, 'wrongTotal'],
  [
    'udhaar without a customer',
    { cashPaise: 0, udhaarPaise: 6000 },
    'unknownCustomer',
  ],
  [
    'a customer of another shop',
    { cashPaise: 0, udhaarPaise: 6000, customerId: shopB.customer },
    'unknownCustomer',
  ],
  [
    'an item of another shop',
    { lines: [{ ...milkBill().lines[0]!, itemId: shopB.milk }] },
    'unknownItem',
  ],
  ['a day in the future', { soldAt: '2099-01-01T00:00:00Z' }, 'wrongTime'],
  ['a number that is used', { number: 'A-1' }, 'numberTaken'],
])('refuses %s, and saves nothing', async (_, changes, refused) => {
  const before = await milkLeft();
  const bill = milkBill(changes);
  expect(await send('bill.create', bill)).toMatchObject({ refused });
  for (const table of ['bills', 'bill_items', 'payments', 'stock_movements']) {
    expect(await rows(table, bill.id), table).toEqual([]);
  }
  expect(await milkLeft()).toBe(before);
});

test('when the last part fails, nothing of the bill is saved', async () => {
  const before = await milkLeft();
  const bill = milkBill();
  // Writing down the operation is the very last step.
  await database.query(
    `create function fail() returns trigger language plpgsql as
     $$ begin raise exception 'stop'; end $$;
     create trigger fail before insert on operations for each row execute function fail()`,
  );
  try {
    await expect(send('bill.create', bill)).rejects.toThrow('stop');
  } finally {
    await database.query('drop function fail cascade');
  }
  expect(await rows('bills', bill.id)).toEqual([]);
  expect(await rows('payments', bill.id)).toEqual([]);
  expect(await milkLeft()).toBe(before);
});

test('the same operation ten times at once makes one bill', async () => {
  const before = await milkLeft();
  const operation = {
    id: crypto.randomUUID(),
    kind: 'bill.create',
    content: milkBill(),
  };
  const answers = await Promise.all(
    Array.from({ length: 10 }, () =>
      runOperation(ownerA, shopA.device, operation),
    ),
  );
  expect(answers).toEqual(Array(10).fill({ id: operation.id }));
  expect(await milkLeft()).toBe(before - 2);
});

test('cancelling twice gives everything back once, and the bill stays', async () => {
  const before = await milkLeft();
  const bill = milkBill({
    cashPaise: 1000,
    upiPaise: 2000,
    udhaarPaise: 3000,
    customerId: shopA.customer,
  });
  await send('bill.create', bill);
  expect(await send('bill.cancel', { billId: bill.id }, staffA)).toMatchObject({
    refused: 'ownerOnly',
  });
  await send('bill.cancel', { billId: bill.id });
  await send('bill.cancel', { billId: bill.id });

  expect(await milkLeft()).toBe(before);
  const refunds = (await rows('payments', bill.id)).filter(
    (payment) => payment.kind === 'refund',
  );
  expect(refunds.map((refund) => refund.amount_paise).sort()).toEqual([
    1000, 2000,
  ]);
  const udhaar = await rows('udhaar_entries', bill.id);
  expect(udhaar.reduce((sum, entry) => sum + entry.amount_paise, 0)).toBe(0);
  const saved = (await listBills(ownerA)).find((one) => one.id === bill.id);
  expect(saved).toMatchObject({ cancelled: true, totalPaise: 6000 });
});

test('an old bill keeps its name and price when the item changes', async () => {
  const bill = milkBill();
  await send('bill.create', bill);
  const { item } = (await findItem(ownerA, shopA.milk))!;
  await saveItem(ownerA, {
    ...item,
    name: 'Milk, new packet',
    pricePaise: 3200,
    startStock: 0,
  });
  const saved = (await listBills(ownerA)).find((one) => one.id === bill.id);
  expect(saved!.lines).toMatchObject([
    { name: 'Milk 500 ml', pricePaise: 3000, amountPaise: 6000 },
  ]);
  // A phone that did not hear about the new price yet: the customer paid the old one.
  expect(await send('bill.create', milkBill())).not.toHaveProperty('refused');
});

test('staff can only give the discount that the owner allows', async () => {
  const discount = milkBill({
    discountPaise: 600,
    totalPaise: 5400,
    cashPaise: 5400,
  });
  expect(await send('bill.create', discount, staffA)).toMatchObject({
    refused: 'tooMuchDiscount',
  });
  await database.query(
    'update shops set staff_discount_limit_percent = 10 where id = $1',
    [shopA.shop],
  );
  expect(await send('bill.create', discount, staffA)).not.toHaveProperty(
    'refused',
  );
});

test('an item added by staff while billing is marked, and can be sold', async () => {
  const id = crypto.randomUUID();
  const content = {
    id,
    name: 'New biscuits',
    barcode: '123',
    unit: 'piece',
    pricePaise: 3000,
  };
  await send('item.quick_add', content, staffA);
  // Another phone met the same packet. Both stay, and one has the barcode.
  await send('item.quick_add', { ...content, id: crypto.randomUUID() }, staffA);
  const line = { ...milkBill().lines[0]!, itemId: id, name: 'New biscuits' };
  expect(
    await send('bill.create', milkBill({ lines: [line] }), staffA),
  ).not.toHaveProperty('refused');
  expect((await findItem(ownerA, id))!.item).toMatchObject({
    addedByStaff: true,
    barcode: '123',
    left: -2,
  });
});

test('each phone gets its own letter, and no phone gets a cost', async () => {
  const [first, second] = [crypto.randomUUID(), crypto.randomUUID()];
  const [one, two] = await Promise.all([
    copyForPhone(ownerA, first),
    copyForPhone(staffA, second),
  ]);
  expect([one.letter, two.letter].sort()).toEqual(['B', 'C']);
  expect((await copyForPhone(ownerA, first)).letter).toBe(one.letter);
  expect(JSON.stringify([one, two]).toLowerCase()).not.toContain('cost');
  expect((await copyForPhone(ownerA, shopA.device)).lastNumber).toBe(count);
  expect(await ownsDevice(ownerA, second)).toBe(false);
});
