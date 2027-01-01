import pg from 'pg';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { shopA } from '../db/seed.ts';
import { adminCounts } from '../server/admin.ts';
import { getDay, getNow, listDays } from '../server/days.ts';
import { inShop, type Member } from '../server/db.ts';
import { deleteOldDemos, makeDemoShop } from '../server/demo.ts';
import { download, toCsv } from '../server/download.ts';
import { listItems } from '../server/items.ts';
import { hasRoom, isTooFast } from '../server/limits.ts';
import { runOperation } from '../server/operations.ts';
import { copyForPhone } from '../server/phone.ts';
import { deleteShop, myShops } from '../server/shops.ts';
import { ownerUrl } from './make-database.ts';

const owner = new pg.Client(ownerUrl('rozbill_test'));
beforeAll(() => owner.connect());
afterAll(() => owner.end());

async function visitor() {
  const { rows } = await owner.query<{ id: string }>(
    `insert into users (name, email, "emailVerified", "isAnonymous")
     values ('Demo', gen_random_uuid() || '@example.com', false, true) returning id`,
  );
  return rows[0]!.id;
}

const newDemo = async (
  { now, from = null }: { now?: Date; from?: string | null } = {},
  userId?: string,
) => {
  const member: Member = {
    userId: userId ?? (await visitor()),
    shopId: crypto.randomUUID(),
    role: 'owner',
  };
  const deviceId = crypto.randomUUID();
  const id = await makeDemoShop(
    member.userId,
    { shopId: member.shopId, deviceId, language: 'en' },
    from,
    now,
  );
  return { member, deviceId, id };
};

/** Every table with a shop, and how many rows of this shop are in it. */
async function rowsOf(shopId: string) {
  const { rows: tables } = await owner.query<{ name: string }>(
    `select table_name as name from information_schema.columns
     where table_schema = 'public' and column_name = 'shop_id'`,
  );
  const counts: Record<string, number> = {};
  for (const { name } of tables) {
    const { rows } = await owner.query<{ count: number }>(
      `select count(*)::int as count from ${name} where shop_id = $1`,
      [shopId],
    );
    counts[name] = rows[0]!.count;
  }
  return counts;
}

// Midday, the evening, just after four in the morning (the day has begun) and just before.
test.each([
  '2026-12-31T12:00:00+05:30',
  '2026-12-31T23:30:00+05:30',
  '2026-12-31T04:10:00+05:30',
  '2027-01-01T03:50:00+05:30',
])('30 days that add up, made at %s', async (time) => {
  const { member } = await newDemo({ now: new Date(time) });
  const days = await listDays(member);
  expect(days).toHaveLength(30);
  const closed = await Promise.all(
    days.slice(1).map(({ shopDay }) => getDay(member, shopDay)),
  );
  for (const { count, drawer, salesPaise } of closed) {
    expect(salesPaise).toBeGreaterThan(0);
    // What the count expected is what our own sums say.
    expect(count!.expectedPaise).toBe(drawer.expectedPaise);
    expect(drawer.expectedPaise).toBeGreaterThan(0);
  }
  const today = await getDay(member, days[0]!.shopDay);
  expect(today.count).toBeNull();
  expect(today.billCount).toBeGreaterThan(0);

  const { rows } = await owner.query<{ late: number }>(
    'select count(*)::int as late from bills where shop_id = $1 and sold_at > $2',
    [member.shopId, time],
  );
  expect(rows[0]!.late).toBe(0);
});

test.each([9, 13, 17, 23])(
  'at %i:00 something runs low, some people owe, and nothing is below zero',
  async (hour) => {
    const now = new Date(
      Date.UTC(2027, 0, 15 + hour, hour) - 5.5 * 60 * 60_000,
    );
    const { member } = await newDemo({ now });
    const { low, udhaar } = await getNow(member);
    expect(low.length).toBeGreaterThan(0);
    expect(udhaar.customerCount).toBeGreaterThan(2);
    const items = await listItems(member);
    expect(items.filter((item) => item.left < 0)).toEqual([]);
  },
);

test('the first phone goes on with the next number, and can sell', async () => {
  const { member, deviceId } = await newDemo();
  const copy = await copyForPhone(member, deviceId);
  expect(copy.letter).toBe('A');
  expect(copy.lastNumber).toBeGreaterThan(300);
  expect(copy.day?.isClosed).toBe(false);
});

test('opening the link again gives the same shop', async () => {
  const first = await newDemo();
  const again = await newDemo({}, first.member.userId);
  expect(again.id).toBe(first.member.shopId);
  expect(await myShops(first.member.userId)).toMatchObject([
    { id: first.member.shopId, isDemo: true },
  ]);
});

test('many visitors at once all get a shop, and one who taps twice gets one', async () => {
  const twice = await visitor();
  const made = await Promise.all([
    ...Array.from({ length: 6 }, () => newDemo()),
    newDemo({}, twice),
    newDemo({}, twice),
  ]);
  expect(new Set(made.map(({ id }) => id)).size).toBe(7);
  expect(made.at(-1)!.id).toBe(made.at(-2)!.id);
});

test('one address gets ten demo shops, and others still get one', async () => {
  await owner.query(
    `insert into shops (name, kind, phone, is_demo, expires_at, visitor)
     select 'Demo', 'kirana', '9000000001', true, now() + interval '1 day', 'office'
     from generate_series(1, 9)`,
  );
  expect((await newDemo({ from: 'office' })).id).toBeTruthy();
  expect((await newDemo({ from: 'office' })).id).toBeNull();
  expect((await newDemo({ from: 'home' })).id).toBeTruthy();
});

test('after a day a demo shop leaves nothing behind, and real shops stay', async () => {
  const { member } = await newDemo();
  const kept = await newDemo();
  const before = await rowsOf(shopA.shop);
  expect((await rowsOf(member.shopId)).bills).toBeGreaterThan(300);
  await owner.query(
    `update shops set expires_at = now() - interval '1 second' where id = $1`,
    [member.shopId],
  );
  await owner.query(
    `update users set "createdAt" = now() - interval '25 hours' where id = $1`,
    [member.userId],
  );
  // It is over at once, also before it is deleted.
  expect(await myShops(member.userId)).toEqual([]);
  await deleteOldDemos();

  const left = await rowsOf(member.shopId);
  expect(left).toEqual(
    Object.fromEntries(Object.keys(left).map((name) => [name, 0])),
  );
  for (const [table, column, value] of [
    ['shops', 'id', member.shopId],
    ['users', 'id', member.userId],
  ]) {
    const { rowCount } = await owner.query(
      `select from ${table} where ${column} = $1`,
      [value],
    );
    expect(rowCount, table).toBe(0);
  }
  expect(await rowsOf(shopA.shop)).toEqual(before);
  expect((await rowsOf(kept.member.shopId)).bills).toBeGreaterThan(300);
});

test('deleting a shop also deletes the logins that belong to no other shop', async () => {
  const { member } = await newDemo();
  await deleteShop(member);
  const { rowCount } = await owner.query('select from users where id = $1', [
    member.userId,
  ]);
  expect(rowCount).toBe(0);
});

test('a demo shop can not be filled without end', async () => {
  const { member, deviceId } = await newDemo();
  const quickAdd = () =>
    runOperation(member, deviceId, {
      id: crypto.randomUUID(),
      kind: 'item.quick_add',
      content: {
        id: crypto.randomUUID(),
        name: 'Pen',
        barcode: null,
        unit: 'piece',
        pricePaise: 1000,
      },
    });
  expect(await quickAdd()).not.toHaveProperty('refused');
  await owner.query(
    `insert into items (shop_id, name, price_paise)
     select $1, 'Pen ' || n, 1000 from generate_series(1, 273) n`,
    [member.shopId],
  );
  expect(await quickAdd()).toMatchObject({ refused: 'tooMany' });
  // The same number is fine in a real shop.
  const real: Member = {
    userId: shopA.owner,
    shopId: shopA.shop,
    role: 'owner',
  };
  expect(await inShop(real, (client) => hasRoom(client, 'items', 300))).toBe(
    true,
  );
});

test('requests are counted for each person and minute', async () => {
  const who = crypto.randomUUID();
  expect(await isTooFast(who, 2)).toBe(false);
  expect(await isTooFast(who, 2)).toBe(false);
  expect(await isTooFast(who, 2)).toBe(true);
  expect(await isTooFast(crypto.randomUUID(), 2)).toBe(false);
});

test('the download has every bill, and the udhaar adds up', async () => {
  const { member } = await newDemo();
  const lines = async (name: Parameters<typeof download>[1]) =>
    (await download(member, name)).trim().split('\r\n').slice(1);
  const counts = await rowsOf(member.shopId);
  expect(await lines('bills')).toHaveLength(counts.bills!);
  expect(await lines('bill-items')).toHaveLength(counts.bill_items!);
  expect(await lines('items')).toHaveLength(counts.items!);
  const udhaar = await lines('udhaar');
  expect(udhaar).toHaveLength(counts.udhaar_entries!);
  const paise = udhaar.reduce(
    (sum, line) => sum + Math.round(Number(line.split(',')[4]) * 100),
    0,
  );
  expect(paise).toBe((await getNow(member)).udhaar.totalPaise);
  expect(() => download({ ...member, role: 'staff' }, 'items')).toThrow(
    'owner',
  );
});

test('a name can not break the file or start a formula', () => {
  expect(toCsv([['a, "b"', '=1+1', '-20.00', null, 'चीनी']])).toBe(
    '\uFEFF"a, ""b""",\'=1+1,-20.00,,चीनी\r\n',
  );
});

test('the numbers count real shops only', async () => {
  const before = await adminCounts();
  expect(before.shops).toBeGreaterThanOrEqual(2);
  expect(before.bills).toBeGreaterThan(0);
  await newDemo();
  expect(await adminCounts()).toEqual(before);
  // One more bill of a real shop does count.
  await inShop(
    { userId: shopA.owner, shopId: shopA.shop, role: 'owner' },
    (client) =>
      client.query(
        `insert into bills (id, shop_id, number, device_id, made_by, sold_at, shop_day,
           subtotal_paise, total_paise)
         select gen_random_uuid(), shop_id, 'X-1', device_id, made_by, now(), shop_day, 100, 100
         from bills limit 1`,
      ),
  );
  expect((await adminCounts()).bills).toBe(before.bills + 1);
});
