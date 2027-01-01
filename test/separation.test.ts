import pg from 'pg';
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import { markAsLive, refuseOnLive, shopA, shopB } from '../db/seed.ts';
import { asPerson, inShop, type Member } from '../server/db.ts';
import { ownerUrl } from './make-database.ts';

const owner = new pg.Client(ownerUrl('rozbill_test'));
const ownerA: Member = {
  userId: shopA.owner,
  shopId: shopA.shop,
  role: 'owner',
};
const staffA: Member = {
  userId: shopA.staff,
  shopId: shopA.shop,
  role: 'staff',
};

/** Tables that belong to no shop. A new name here needs a good reason. */
const noShop = {
  users: 'people, for the login',
  sessions: 'the login',
  accounts: 'the login',
  verifications: 'the login',
  request_counts: 'how often someone asks, without what they ask',
  schema_migrations: 'which migrations have run. The app can not even read it',
};

await owner.connect();
const { rows: tables } = await owner.query<{
  name: string;
  has_shop: boolean;
  on: boolean;
  forced: boolean;
  policies: number;
}>(`
  select c.relname as name, c.relrowsecurity as on, c.relforcerowsecurity as forced,
    exists (select from pg_attribute a where a.attrelid = c.oid and a.attname = 'shop_id'
      and a.attnotnull) as has_shop,
    (select count(*)::int from pg_policy p where p.polrelid = c.oid
      and p.polqual is not null and p.polwithcheck is not null) as policies
  from pg_class c
  where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p')
  order by 1`);
const shopTables = tables
  .map((table) => table.name)
  .filter((name) => !(name in noShop) && name !== 'shops');

/** One row of shop B in the tables that the sample data leaves empty. */
beforeAll(async () => {
  const day = '2026-12-30';
  for (const [table, columns, values] of [
    ['invites', 'token_hash, expires_at', ['hash-b', '2099-01-01']],
    ['supplier_bills', 'supplier', ['Milk supplier']],
    [
      'cash_movements',
      'direction, amount_paise, reason, shop_day',
      ['out', 100, 'x', day],
    ],
    [
      'day_closes',
      'shop_day, counted_paise, expected_paise, closed_by',
      [day, 1, 1, shopB.owner],
    ],
    ['ai_uses', 'day', [day]],
    ['supplier_names', 'name, item_id', ['soap', shopB.milk]],
    ['problems', 'role, page, version, message', ['owner', '/', 'x', 'x']],
    [
      'operations',
      'id, device_id, kind, content_hash, result',
      [crypto.randomUUID(), shopB.device, 'x', 'x', '{}'],
    ],
    [
      'pictures',
      'id, bytes, type',
      [crypto.randomUUID(), Buffer.from('x'), 'image/png'],
    ],
  ] as const) {
    const places = values.map((_, i) => `$${i + 2}`).join(', ');
    await owner.query(
      `insert into ${table} (shop_id, ${columns}) values ($1, ${places})`,
      [shopB.shop, ...values],
    );
  }
});
afterAll(() => owner.end());

test.each(tables.filter((table) => !(table.name in noShop)))(
  '$name is protected by row-level security',
  (table) => {
    expect(table.on && table.forced).toBe(true);
    if (table.name !== 'shops') expect(table.has_shop).toBe(true);
    expect(table.policies).toBe(1);
  },
);

test('the role of the app owns nothing and can not skip row-level security', async () => {
  const { rows } = await inShop(ownerA, (client) =>
    client.query(`
      select current_user as name, rolsuper, rolbypassrls, rolcreaterole,
        (select count(*) from pg_class where relowner = r.oid) as owns
      from pg_roles r where rolname = current_user`),
  );
  expect(rows).toEqual([
    {
      name: 'rozbill_app',
      rolsuper: false,
      rolbypassrls: false,
      rolcreaterole: false,
      owns: 0,
    },
  ]);
});

describe.each(shopTables)('shop A and the table %s of shop B', (table) => {
  test('there is something to protect', async () => {
    const { rowCount } = await owner.query(
      `select from ${table} where shop_id = $1`,
      [shopB.shop],
    );
    expect(rowCount).toBeGreaterThan(0);
  });

  test('can not read it', async () => {
    const { rows } = await inShop(ownerA, (client) =>
      client.query(`select shop_id from ${table}`),
    );
    expect(rows.filter((row) => row.shop_id !== shopA.shop)).toEqual([]);
  });

  test('can not change or delete it', async () => {
    for (const command of [
      `update ${table} set shop_id = shop_id where shop_id = $1`,
      `delete from ${table} where shop_id = $1`,
    ]) {
      const changed = await inShop(ownerA, (client) =>
        client.query(command, [shopB.shop]),
      ).then(
        (result) => result.rowCount,
        (error: pg.DatabaseError) => error.code,
      );
      // Nothing found, or "permission denied".
      expect([0, '42501']).toContain(changed);
    }
  });

  test('can not add to it', async () => {
    const { rows } = await owner.query(
      `select to_json(t) as row from ${table} t where shop_id = $1 limit 1`,
      [shopB.shop],
    );
    const row = { ...rows[0].row, id: crypto.randomUUID() };
    await expect(
      inShop(ownerA, (client) =>
        client.query(
          `insert into ${table} select * from json_populate_record(null::${table}, $1)`,
          [row],
        ),
      ),
    ).rejects.toMatchObject({ code: '42501' });
  });

  test('without a shop there are no rows', async () => {
    const { rowCount } = await asPerson(shopA.owner, (client) =>
      client.query(`select from ${table}`),
    );
    expect(rowCount).toBe(0);
  });
});

test('a bill of shop A can not use an item of shop B', async () => {
  const add = (itemId: string) =>
    inShop(ownerA, (client) =>
      client.query(
        `insert into bill_items (shop_id, bill_id, item_id, name, unit, quantity, price_paise, amount_paise)
         values ($1, $2, $3, 'Milk', 'piece', 1, 100, 100)`,
        [shopA.shop, shopA.cashBill, itemId],
      ),
    );
  await expect(add(shopB.milk)).rejects.toMatchObject({ code: '23503' });
  await expect(add(shopA.milk)).resolves.toMatchObject({ rowCount: 1 });
});

test('staff find no costs, and the owner does', async () => {
  for (const table of ['item_costs', 'bill_item_costs']) {
    const count = (member: Member) =>
      inShop(
        member,
        async (client) => (await client.query(`select from ${table}`)).rowCount,
      );
    expect(await count(staffA)).toBe(0);
    expect(await count(ownerA)).toBe(2);
  }
});

test('nobody can change or delete what is only added to', async () => {
  for (const table of [
    'stock_movements',
    'udhaar_entries',
    'payments',
    'cash_movements',
    'day_closes',
    'bill_items',
    'operations',
  ]) {
    for (const command of [
      `update ${table} set created_at = now()`,
      `delete from ${table}`,
    ]) {
      await expect(
        inShop(ownerA, (client) => client.query(command)),
      ).rejects.toMatchObject({ code: '42501' });
    }
  }
});

describe('inShop', () => {
  test('forgets the shop after the transaction', async () => {
    await inShop(ownerA, (client) => client.query('select 1'));
    const { rowCount } = await asPerson(shopB.owner, (client) =>
      client.query('select from bills'),
    );
    expect(rowCount).toBe(0);
  });

  test('saves nothing when a part fails', async () => {
    const name = 'Only half saved';
    await expect(
      inShop(ownerA, async (client) => {
        await client.query(
          'insert into customers (shop_id, name) values ($1, $2)',
          [shopA.shop, name],
        );
        throw new Error('stop');
      }),
    ).rejects.toThrow('stop');
    const { rowCount } = await owner.query(
      'select from customers where name = $1',
      [name],
    );
    expect(rowCount).toBe(0);
  });

  test('refuses to work as the owner of the database', async () => {
    vi.stubEnv('DATABASE_URL', ownerUrl('rozbill_test'));
    vi.resetModules();
    const again = await import('../server/db.ts');
    await expect(
      again.inShop(ownerA, (client) => client.query('select 1')),
    ).rejects.toThrow('must connect as rozbill_app');
    await again.getPool().end();
    vi.unstubAllEnvs();
  });
});

test('the reset refuses a database that is marked as live', async () => {
  await expect(refuseOnLive(owner)).resolves.toBeUndefined();
  await owner.query('begin');
  await markAsLive(owner);
  await expect(refuseOnLive(owner)).rejects.toThrow('live database');
  await owner.query('rollback');
});
