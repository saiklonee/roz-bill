import type { PoolClient } from 'pg';
import { getPool } from './db.ts';

// Limits that a real shop never meets. They stop a program that fills the free database.

/** Counts this request, and says whether there were too many in this minute. */
export async function isTooFast(who: string, mostPerMinute: number) {
  const { rows } = await getPool().query<{ count: number }>(
    `insert into request_counts (who, minute) values ($1, date_trunc('minute', now()))
     on conflict (who, minute) do update set count = request_counts.count + 1
     returning count`,
    [who],
  );
  return rows[0]!.count > mostPerMinute;
}

/** How many rows a shop can have. A demo shop only lives for a day. */
const most = {
  items: { shop: 5000, demo: 300 },
  customers: { shop: 5000, demo: 300 },
  pictures: { shop: 5000, demo: 50 },
};

export async function hasRoom(
  client: PoolClient,
  table: keyof typeof most,
  adding = 1,
) {
  // The name of the table is one of the three above, never something from outside.
  const { rows } = await client.query<{ is_demo: boolean; count: number }>(
    `select is_demo, (select count(*) from ${table}) as count from shops`,
  );
  const { is_demo, count } = rows[0]!;
  return count + adding <= most[table][is_demo ? 'demo' : 'shop'];
}

/** Bills are counted per shop day, because a real shop makes them for years. In a demo, all of them. */
export async function hasRoomForBill(client: PoolClient, shopDay: string) {
  const { rows } = await client.query<{ is_demo: boolean; count: number }>(
    `select is_demo, (select count(*) from bills where is_demo or shop_day = $1) as count
     from shops`,
    [shopDay],
  );
  return rows[0]!.count < (rows[0]!.is_demo ? 1500 : 2000);
}
