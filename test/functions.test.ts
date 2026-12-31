import pg from 'pg';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { shopA, shopB } from '../db/seed.ts';
import { asPerson, inShop } from '../server/db.ts';
import { createShop, findShop, myShops } from '../server/shops.ts';
import { ownerUrl } from './make-database.ts';

const owner = new pg.Client(ownerUrl('rozbill_test'));
beforeAll(() => owner.connect());
afterAll(() => owner.end());

async function newPerson() {
  const { rows } = await owner.query<{ id: string }>(
    `insert into users (name, email, "emailVerified")
     values ('New person', gen_random_uuid() || '@example.com', true) returning id`,
  );
  return rows[0]!.id;
}

const newShop = () => ({
  id: crypto.randomUUID(),
  deviceId: crypto.randomUUID(),
  name: '  Asha Stores ',
  kind: 'kirana' as const,
  phone: '9876543210',
  upiId: '',
  language: 'hi' as const,
});

test('a new shop has an owner and a first phone, also when it is sent twice', async () => {
  const person = await newPerson();
  const shop = newShop();
  await createShop({ id: person, name: 'Asha' }, shop);
  await createShop({ id: person, name: 'Asha' }, shop);
  expect(await myShops(person)).toEqual([
    {
      id: shop.id,
      name: 'Asha Stores',
      kind: 'kirana',
      role: 'owner',
      personName: 'Asha',
      language: 'hi',
      photoId: null,
      personPhotoId: null,
      isDemo: false,
    },
  ]);
  const { rows } = await owner.query(
    'select letter from devices where shop_id = $1',
    [shop.id],
  );
  expect(rows).toEqual([{ letter: 'A' }]);
});

test('if the phone can not be saved, there is no shop either', async () => {
  const shop = { ...newShop(), deviceId: shopA.device };
  await expect(
    createShop({ id: await newPerson(), name: 'Asha' }, shop),
  ).rejects.toThrow();
  const { rowCount } = await owner.query('select from shops where id = $1', [
    shop.id,
  ]);
  expect(rowCount).toBe(0);
});

test('nobody gets into a shop by using its id', async () => {
  const person = await newPerson();
  await expect(
    createShop({ id: person, name: 'X' }, { ...newShop(), id: shopA.shop }),
  ).rejects.toThrow('taken');
  expect(await findShop(person, shopA.shop)).toBeUndefined();
  expect(await findShop(shopA.owner, shopB.shop)).toBeUndefined();
  expect(await findShop(shopA.owner, 'not-an-id')).toBeUndefined();
  expect(await findShop(shopA.staff, shopA.shop)).toMatchObject({
    role: 'staff',
  });
});

test('of two people with the same invite, one gets in', async () => {
  await owner.query(
    `insert into invites (shop_id, token_hash, expires_at)
     values ($1, 'good', now() + interval '1 day'), ($1, 'old', now() - interval '1 day')`,
    [shopA.shop],
  );
  const join = async (hash: string) => {
    const person = await newPerson();
    const { rows } = await asPerson(person, (client) =>
      client.query("select join_shop($1, 'Helper', 'en') as shop", [hash]),
    );
    return rows[0].shop as string | null;
  };
  const both = await Promise.all([join('good'), join('good')]);
  expect(both.filter((shop) => shop === shopA.shop)).toHaveLength(1);
  expect(await join('good')).toBeNull();
  expect(await join('old')).toBeNull();
});

test('someone who was removed does not see the shop any more', async () => {
  const setRemoved = (at: Date | null) =>
    owner.query('update shop_members set removed_at = $1 where user_id = $2', [
      at,
      shopB.staff,
    ]);
  await setRemoved(new Date());
  expect(await myShops(shopB.staff)).toEqual([]);
  await setRemoved(null);
  expect(await myShops(shopB.staff)).toHaveLength(1);
});

test('staff save the costs of a bill without seeing them', async () => {
  await owner.query('delete from bill_item_costs where shop_id = $1', [
    shopA.shop,
  ]);
  const seen = await inShop(
    { userId: shopA.staff, shopId: shopA.shop, role: 'staff' },
    async (client) => {
      await client.query('select save_bill_costs($1)', [shopA.udhaarBill]);
      // A bill of another shop: nothing happens.
      await client.query('select save_bill_costs($1)', [shopB.cashBill]);
      return (await client.query('select from bill_item_costs')).rowCount;
    },
  );
  expect(seen).toBe(0);
  const { rows } = await owner.query(
    'select cost_paise from bill_item_costs where shop_id = $1',
    [shopA.shop],
  );
  expect(rows).toEqual([{ cost_paise: 4200 }]);
});

// Last, because shop B is gone after it.
test('only the owner deletes a shop, and then nothing of it is left', async () => {
  const remove = (person: string) =>
    asPerson(person, (client) =>
      client.query('select delete_shop($1)', [shopB.shop]),
    );
  await expect(remove(shopB.staff)).rejects.toThrow('Only the owner');
  await expect(remove(shopA.owner)).rejects.toThrow('Only the owner');
  await remove(shopB.owner);

  const { rows: tables } = await owner.query<{ name: string }>(
    `select table_name as name from information_schema.columns
     where table_schema = 'public' and column_name = 'shop_id'`,
  );
  for (const { name } of tables) {
    const { rowCount } = await owner.query(
      `select from ${name} where shop_id = $1`,
      [shopB.shop],
    );
    expect(rowCount, name).toBe(0);
  }
});
