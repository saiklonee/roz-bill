import { expect, test } from 'vitest';
import { shopA, shopB } from '../db/seed.ts';
import { itemSchema, type ItemForm } from '../lib/item.ts';
import type { Member } from '../server/db.ts';
import {
  archiveItem,
  correctStock,
  findItem,
  listItems,
  saveItem,
} from '../server/items.ts';
import { findPicture, pictureType, savePicture } from '../server/pictures.ts';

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

const soap = (changes: Partial<ItemForm> = {}): ItemForm => ({
  id: crypto.randomUUID(),
  name: 'Bath soap',
  barcode: null,
  unit: 'piece',
  pricePaise: 3800,
  costPaise: 3000,
  picture: 'soap',
  colour: 'own',
  photoId: null,
  category: null,
  countsStock: true,
  lowAt: 5,
  startStock: 12,
  ...changes,
});

test('saving a new item twice makes one item with its stock once', async () => {
  const item = soap();
  await saveItem(ownerA, item);
  await saveItem(ownerA, { ...item, pricePaise: 4000, category: 'Soap' });
  const saved = await findItem(ownerA, item.id);
  expect(saved!.item).toMatchObject({ pricePaise: 4000, left: 12 });
  expect(saved!.changes).toHaveLength(1);
});

test('the same barcode works in two shops, but not twice in one', async () => {
  const barcode = '8901234567890';
  const first = soap({ barcode });
  await saveItem(ownerA, first);
  await saveItem(ownerB, soap({ barcode }));
  await expect(saveItem(ownerA, soap({ barcode }))).rejects.toMatchObject({
    constraint: 'items_shop_id_barcode_key',
  });
  // Taken off the list, its barcode is free again.
  await archiveItem(ownerA, first.id);
  await saveItem(ownerA, soap({ barcode }));
});

test('correcting the stock adds a change and leaves the old ones', async () => {
  const item = soap();
  await saveItem(ownerA, item);
  const count = {
    id: crypto.randomUUID(),
    itemId: item.id,
    counted: 9,
    note: 'Three were broken',
  };
  await correctStock(ownerA, count);
  await correctStock(ownerA, count);
  const saved = await findItem(ownerA, item.id);
  expect(saved!.item.left).toBe(9);
  expect(saved!.changes.map((change) => change.quantity).sort()).toEqual([
    -3, 12,
  ]);
});

test('staff get no cost', async () => {
  const costs = (member: Member) =>
    listItems(member).then((items) =>
      items.filter((item) => item.costPaise !== null),
    );
  expect(await costs(ownerA)).not.toEqual([]);
  expect(await costs(staffA)).toEqual([]);
});

test('an item of another shop is not found and can not be taken over', async () => {
  expect(await findItem(ownerA, shopB.milk)).toBeUndefined();
  await expect(saveItem(ownerA, soap({ id: shopB.milk }))).rejects.toThrow();
  const theirs = await findItem(ownerB, shopB.milk);
  expect(theirs!.item.name).toBe('Milk 500 ml');
});

test('decimals and negative amounts are refused', () => {
  for (const wrong of [
    { pricePaise: 10.5 },
    { pricePaise: -1 },
    { name: ' ' },
    { startStock: -1 },
  ]) {
    expect(itemSchema.safeParse(soap(wrong)).success).toBe(false);
  }
});

test('a picture belongs to one shop, and the old one goes when it is replaced', async () => {
  const [first, second] = [crypto.randomUUID(), crypto.randomUUID()];
  const png = Buffer.from('\x89PNG\r\n\x1a\nrest', 'latin1');
  await savePicture(ownerA, first, png, 'image/png');
  await savePicture(ownerA, second, png, 'image/png');
  expect(await findPicture(ownerB, first)).toBeUndefined();

  const item = soap({ photoId: first });
  await saveItem(ownerA, item);
  await saveItem(ownerA, { ...item, photoId: second });
  expect(await findPicture(ownerA, first)).toBeUndefined();
  expect((await findPicture(ownerA, second))!.bytes.equals(png)).toBe(true);
  await expect(saveItem(ownerB, soap({ photoId: second }))).rejects.toThrow();
});

test('only real pictures are pictures', () => {
  expect(pictureType(Buffer.from([0xff, 0xd8, 0xff, 0xe0]))).toBe('image/jpeg');
  expect(pictureType(Buffer.from('<svg onload="alert(1)">'))).toBeUndefined();
  expect(pictureType(Buffer.from('<html>'))).toBeUndefined();
});
