import type { PoolClient } from 'pg';
import type { Language } from '../lib/words/language.ts';
import { asPerson } from './db.ts';
import { demoDays } from './demo-days.ts';

const names = {
  en: { shop: 'Ramesh Kirana', owner: 'Ramesh Patil' },
  hi: { shop: 'रमेश किराना', owner: 'रमेश पाटिल' },
};

/**
 * The demo shop of this person, filled with 30 days, or nothing when there are too many. Someone
 * who has one gets the same one again. All in one transaction, so nobody sees half a shop.
 */
export const makeDemoShop = (
  userId: string,
  shop: { shopId: string; deviceId: string; language: Language },
  visitor: string | null,
  now = new Date(),
) =>
  asPerson(userId, async (client) => {
    const { shopId, deviceId, language } = shop;
    const { rows } = await client.query<{ id: string | null }>(
      'select make_demo_shop($1, $2, $3, $4, $5, $6, $7, $8) as id',
      [
        shopId,
        names[language].shop,
        '9000000001',
        // Not a real address, so nobody can pay to it by mistake.
        'demo@example',
        names[language].owner,
        language,
        deviceId,
        visitor,
      ],
    );
    const id = rows[0]!.id;
    if (id !== shopId) return id;

    // From here on this transaction works inside the new shop, under the same rules as every shop.
    await client.query(
      `select set_config('app.shop_id', $1, true), set_config('app.role', 'owner', true)`,
      [shopId],
    );
    const days = demoDays(now, { userId, ...shop });
    for (const [table, content] of Object.entries(days)) {
      await insertRows(client, table, content);
    }
    return id;
  });

/** All rows at once. The names of the table and its columns come from demo-days.ts, never from outside. */
async function insertRows(client: PoolClient, table: string, rows: object[]) {
  if (!rows[0]) return;
  const columns = Object.keys(rows[0]).join(', ');
  await client.query(
    `insert into ${table} (${columns})
     select ${columns} from json_populate_recordset(null::${table}, $1)`,
    [JSON.stringify(rows)],
  );
}

/** Once a day, and whenever someone makes a demo shop. */
export const deleteOldDemos = () =>
  asPerson('', (client) => client.query('select delete_old_demos()'));
