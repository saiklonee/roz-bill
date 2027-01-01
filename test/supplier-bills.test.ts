import { expect, test, vi } from 'vitest';
import { shopA, shopB } from '../db/seed.ts';
import type { ItemForm } from '../lib/item.ts';
import {
  confirmedBillSchema,
  sampleReading,
  type ConfirmedBill,
} from '../lib/supplier-bill.ts';
import { inShop, type Member } from '../server/db.ts';
import { findItem, listItems, saveItem } from '../server/items.ts';
import {
  confirmSupplierBill,
  findSupplierBill,
  readSupplierBill,
} from '../server/supplier-bills.ts';

const ownerA: Member = {
  userId: shopA.owner,
  shopId: shopA.shop,
  role: 'owner',
};
const staffA: Member = { ...ownerA, userId: shopA.staff, role: 'staff' };
const ownerB: Member = {
  userId: shopB.owner,
  shopId: shopB.shop,
  role: 'owner',
};
const reading = sampleReading('en');

async function readOne(member = ownerA) {
  const id = crypto.randomUUID();
  expect(await readSupplierBill(member, id, false, async () => reading)).toBe(
    'ready',
  );
  return id;
}

async function newItem(name: string, countsStock = true) {
  const item: ItemForm = {
    id: crypto.randomUUID(),
    name,
    barcode: null,
    unit: 'piece',
    pricePaise: 1500,
    costPaise: 1000,
    picture: 'box',
    colour: 'own',
    photoId: null,
    category: null,
    countsStock,
    lowAt: null,
    startStock: 5,
  };
  await saveItem(ownerA, item);
  return item.id;
}

const bill = (
  id: string,
  itemId: string,
  changes: Partial<ConfirmedBill> = {},
): ConfirmedBill => ({
  id,
  supplier: 'Ganesh',
  number: crypto.randomUUID(),
  isAgain: false,
  lines: [
    { nameOnBill: 'x', itemId, newItem: null, quantity: 12, costPaise: 1250 },
  ],
  ...changes,
});

const movements = (member: Member) =>
  inShop(member, async (client) => {
    const { rows } = await client.query<{ count: number }>(
      'select count(*) from stock_movements',
    );
    return rows[0]!.count;
  });

test('reading a bill changes no stock, no item and no cost', async () => {
  const before = [await movements(ownerA), await listItems(ownerA)];
  const id = await readOne();
  expect((await findSupplierBill(ownerA, id))!.isConfirmed).toBe(false);
  expect([await movements(ownerA), await listItems(ownerA)]).toEqual(before);
});

test('confirming adds the stock and the cost, and a second time nothing', async () => {
  const [itemId, id] = [await newItem('Soap A'), await readOne()];
  const sent = bill(id, itemId);
  // Two at the same moment, and one later.
  await Promise.all([
    confirmSupplierBill(ownerA, sent),
    confirmSupplierBill(ownerA, sent),
  ]);
  expect(await confirmSupplierBill(ownerA, sent)).toBe('saved');
  const { item, changes } = (await findItem(ownerA, itemId))!;
  expect(item).toMatchObject({ left: 17, costPaise: 1250 });
  expect(changes.filter((one) => one.kind === 'purchase')).toHaveLength(1);
});

test('one wrong line saves nothing of the bill', async () => {
  const [itemId, id] = [await newItem('Soap B'), await readOne()];
  const sent = bill(id, itemId);
  sent.lines.push({ ...sent.lines[0]!, itemId: crypto.randomUUID() });
  await expect(confirmSupplierBill(ownerA, sent)).rejects.toThrow();
  expect((await findItem(ownerA, itemId))!.item.left).toBe(5);
  expect((await findSupplierBill(ownerA, id))!.isConfirmed).toBe(false);
});

test('a new item comes with its stock, and next time its name is known', async () => {
  const [itemId, id] = [crypto.randomUUID(), await readOne()];
  const line = {
    nameOnBill: 'MUSTARD oil (500 ml)',
    itemId,
    newItem: {
      name: 'Sarson tel',
      unit: 'piece' as const,
      pricePaise: 9500,
    },
    quantity: 4,
    costPaise: 8150,
  };
  await confirmSupplierBill(ownerA, bill(id, itemId, { lines: [line] }));
  expect((await findItem(ownerA, itemId))!.item).toMatchObject({
    name: 'Sarson tel',
    left: 4,
    costPaise: 8150,
    countsStock: true,
  });
  const next = (await findSupplierBill(ownerA, await readOne()))!;
  expect(next.matches[4]).toEqual({ itemId, isGuess: false });
});

test('an item without counted stock only gets its cost', async () => {
  const [itemId, id] = [await newItem('Loose', false), await readOne()];
  await confirmSupplierBill(ownerA, bill(id, itemId));
  expect((await findItem(ownerA, itemId))!.item).toMatchObject({
    left: 0,
    costPaise: 1250,
  });
});

test('the same supplier and number again gives a warning first', async () => {
  const itemId = await newItem('Soap C');
  const paper = { supplier: 'Shree Ganesh Traders', number: '1487' };
  await confirmSupplierBill(ownerA, bill(await readOne(), itemId, paper));
  const id = await readOne();
  expect((await findSupplierBill(ownerA, id))!.seenBefore).toBe(true);
  const again = bill(id, itemId, {
    ...paper,
    supplier: 'shree ganesh TRADERS',
  });
  expect(await confirmSupplierBill(ownerA, again)).toBe('seenBefore');
  expect((await findItem(ownerA, itemId))!.item.left).toBe(17);
  await confirmSupplierBill(ownerA, { ...again, isAgain: true });
  expect((await findItem(ownerA, itemId))!.item.left).toBe(29);
});

test('staff and other shops reach no supplier bill', async () => {
  const [itemId, id] = [await newItem('Soap D'), await readOne()];
  for (const other of [staffA, ownerB]) {
    expect(await findSupplierBill(other, id)).toBeUndefined();
    await expect(
      confirmSupplierBill(other, bill(id, itemId)),
    ).rejects.toThrow();
  }
  const own = await readOne(ownerB);
  await expect(
    confirmSupplierBill(ownerB, bill(own, itemId)),
  ).rejects.toThrow();
  expect((await findItem(ownerA, itemId))!.item.left).toBe(5);
});

test('a photo that can not be read is not kept', async () => {
  const id = crypto.randomUUID();
  for (const answer of [
    undefined,
    { ...reading, isReadable: false },
    { ...reading, lines: [] },
  ]) {
    expect(await readSupplierBill(ownerB, id, false, async () => answer)).toBe(
      'unreadable',
    );
  }
  expect(await findSupplierBill(ownerB, id)).toBeUndefined();
});

test('the same photo is read once, and a shop has 20 photos a day', async () => {
  const read = vi.fn(async () => reading);
  const id = crypto.randomUUID();
  await readSupplierBill(ownerB, id, false, read);
  await readSupplierBill(ownerB, id, false, read);
  expect(read).toHaveBeenCalledTimes(1);
  const answers = [];
  for (let i = 0; i < 21; i++) {
    answers.push(
      await readSupplierBill(ownerB, crypto.randomUUID(), false, read),
    );
  }
  expect(answers.at(-1)).toBe('tooMany');
  expect(read.mock.calls.length).toBeLessThanOrEqual(20);
});

test('a real shop can not use the sample', async () => {
  await expect(
    readSupplierBill(ownerA, crypto.randomUUID(), true, async () => reading),
  ).rejects.toThrow();
});

test('the browser can not send a wrong quantity or cost', () => {
  const good = bill(crypto.randomUUID(), crypto.randomUUID());
  expect(confirmedBillSchema.safeParse(good).success).toBe(true);
  for (const change of [
    { quantity: 0 },
    { quantity: 1.5 },
    { costPaise: -1 },
  ]) {
    const lines = [{ ...good.lines[0]!, ...change }];
    expect(confirmedBillSchema.safeParse({ ...good, lines }).success).toBe(
      false,
    );
  }
  expect(confirmedBillSchema.safeParse({ ...good, lines: [] }).success).toBe(
    false,
  );
});
