import pg from 'pg';
import { expect, test } from 'vitest';
import { shopA, shopB } from '../../db/seed.ts';
import { asPerson, inShop, type Member } from '../../server/db.ts';
import { ownerUrl } from '../make-database.ts';

// I WRITE THIS: the policy for the table "items".
//
// 1. Make the file db/migrations/006_items_policy.sql with one "create policy ... on items".
//    - "using" is a question about a row that is already there: may this shop see it?
//    - "with check" is a question about a row that is about to be written: may this shop write it?
//    - app_shop_id() in 004_separation.sql gives the shop of this transaction.
// 2. Run "npm run test:mine" until everything here passes.
// 3. Take 'items' out of noPolicyYet in test/separation.test.ts, and move this file to test/.
// 4. Run "npm run db:migrate" for your own database.

const ownerA: Member = {
  userId: shopA.owner,
  shopId: shopA.shop,
  role: 'owner',
};
const staffA: Member = { ...ownerA, userId: shopA.staff, role: 'staff' };

const addItem = (member: Member, shopId: string) =>
  inShop(member, (client) =>
    client.query(
      "insert into items (shop_id, name, price_paise) values ($1, 'Salt', 2800)",
      [shopId],
    ),
  );

test('owner and staff see the items of their own shop, and no others', async () => {
  for (const member of [ownerA, staffA]) {
    const { rows } = await inShop(member, (client) =>
      client.query('select id from items where id = any($1)', [
        [shopA.milk, shopA.sugar, shopB.milk, shopB.sugar],
      ]),
    );
    expect(rows.map((row) => row.id).sort()).toEqual([shopA.milk, shopA.sugar]);
  }
});

test('without a shop there are no items', async () => {
  // Adds one first, or this would pass without a policy too.
  await expect(addItem(ownerA, shopA.shop)).resolves.toBeDefined();
  const { rowCount } = await asPerson(shopA.owner, (client) =>
    client.query('select from items'),
  );
  expect(rowCount).toBe(0);
});

test('can add an item to the own shop, and not to another', async () => {
  await expect(addItem(ownerA, shopA.shop)).resolves.toBeDefined();
  await expect(addItem(ownerA, shopB.shop)).rejects.toThrow(
    'row-level security',
  );
});

test('can change the own item, and not the item of another shop', async () => {
  const setPrice = async (itemId: string) =>
    (
      await inShop(ownerA, (client) =>
        client.query('update items set price_paise = 3100 where id = $1', [
          itemId,
        ]),
      )
    ).rowCount;
  expect(await setPrice(shopA.milk)).toBe(1);
  expect(await setPrice(shopB.milk)).toBe(0);
});

test('can not move an item to another shop', async () => {
  const owner = new pg.Client(ownerUrl('rozbill_test'));
  await owner.connect();
  // An item that nothing points to, so only the policy can stop the move.
  const { rows } = await owner.query<{ id: string }>(
    `insert into items (shop_id, name, price_paise)
     values ($1, 'Matches', 200) returning id`,
    [shopA.shop],
  );
  await owner.end();
  await expect(
    inShop(ownerA, (client) =>
      client.query('update items set shop_id = $1 where id = $2', [
        shopB.shop,
        rows[0]!.id,
      ]),
    ),
  ).rejects.toThrow('row-level security');
});
