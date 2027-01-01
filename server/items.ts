import type { PoolClient } from 'pg';
import type { ItemForm, OwnerItem, StockCount } from '../lib/item.ts';
import { inShop, type Member } from './db.ts';
import { hasRoom } from './limits.ts';
import { deletePicture } from './pictures.ts';

/** The stock of an item is the sum of its changes. Staff get no cost: the database hides it. */
const selectItems = `
  select i.id, i.name, i.barcode, i.unit, i.price_paise as "pricePaise", i.picture, i.colour,
    i.photo_id as "photoId", i.category, i.counts_stock as "countsStock", i.low_at as "lowAt",
    i.added_by_staff as "addedByStaff", c.cost_paise as "costPaise",
    coalesce((select sum(m.quantity) from stock_movements m
      where m.shop_id = i.shop_id and m.item_id = i.id), 0) as left
  from items i
  left join item_costs c on c.shop_id = i.shop_id and c.item_id = i.id
  where i.archived_at is null`;

export const listItems = (member: Member) =>
  inShop(member, async (client) => {
    const { rows } = await client.query<OwnerItem>(
      `${selectItems} order by lower(i.name), i.id`,
    );
    return rows;
  });

export interface StockChange {
  id: string;
  kind: 'start' | 'sale' | 'cancel' | 'purchase' | 'correction';
  quantity: number;
  note: string | null;
  billNumber: string | null;
  /** ISO text, because it goes to the browser. */
  at: string;
}

/** One item with its newest stock changes, or nothing. */
export const findItem = (member: Member, itemId: string) =>
  inShop(member, async (client) => {
    const { rows } = await client.query<OwnerItem>(
      `${selectItems} and i.id::text = $1`,
      [itemId],
    );
    if (!rows[0]) return undefined;
    const changes = await client.query<StockChange>(
      `select m.id, m.kind, m.quantity, m.note, b.number as "billNumber",
         to_char(m.created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as at
       from stock_movements m
       left join bills b on b.shop_id = m.shop_id and b.id = m.bill_id
       where m.item_id = $1 order by m.created_at desc, m.id limit 50`,
      [itemId],
    );
    return { item: rows[0], changes: changes.rows };
  });

/** Adds an item, or changes it when the id is there already. */
export const saveItem = (member: Member, item: ItemForm) =>
  inShop(member, (client) => writeItem(client, member, item));

export const saveItems = (member: Member, items: ItemForm[]) =>
  inShop(member, async (client) => {
    for (const item of items) await writeItem(client, member, item);
  });

/** For a caller that has its own transaction. */
export async function writeItem(
  client: PoolClient,
  member: Member,
  item: ItemForm,
) {
  const { rows: before } = await client.query<{ photo_id: string | null }>(
    'select photo_id from items where id = $1 for update',
    [item.id],
  );
  if (!before[0] && !(await hasRoom(client, 'items'))) {
    throw new Error('This shop has too many items');
  }
  // The unit never changes: the stock and the price are counted in it.
  await client.query(
    `insert into items (id, shop_id, name, barcode, unit, price_paise, picture, colour,
       photo_id, counts_stock, low_at, category)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
     on conflict (id) do update set name = excluded.name, barcode = excluded.barcode,
       price_paise = excluded.price_paise, picture = excluded.picture, colour = excluded.colour,
       photo_id = excluded.photo_id, counts_stock = excluded.counts_stock,
       low_at = excluded.low_at, category = excluded.category, added_by_staff = false, updated_at = now()`,
    [
      item.id,
      member.shopId,
      item.name,
      item.barcode,
      item.unit,
      item.pricePaise,
      item.picture,
      item.colour,
      item.photoId,
      item.countsStock,
      item.lowAt,
      item.category,
    ],
  );
  if (item.costPaise === null) {
    await client.query('delete from item_costs where item_id = $1', [item.id]);
  } else {
    await client.query(
      `insert into item_costs (shop_id, item_id, cost_paise) values ($1, $2, $3)
       on conflict (shop_id, item_id) do update set cost_paise = excluded.cost_paise`,
      [member.shopId, item.id, item.costPaise],
    );
  }
  if (!before[0] && item.countsStock && item.startStock > 0) {
    await client.query(
      `insert into stock_movements (shop_id, item_id, kind, quantity)
       values ($1, $2, 'start', $3)`,
      [member.shopId, item.id, item.startStock],
    );
  }
  const oldPhoto = before[0]?.photo_id;
  if (oldPhoto && oldPhoto !== item.photoId) {
    await deletePicture(client, oldPhoto);
  }
}

/** Writes the difference between the count and the list as one more change. */
export const correctStock = (member: Member, count: StockCount) =>
  inShop(member, async (client) => {
    // "for update": two counts at the same moment go one after the other.
    const { rowCount } = await client.query(
      'select from items where id = $1 for update',
      [count.itemId],
    );
    if (!rowCount) throw new Error('No such item');
    await client.query(
      `insert into stock_movements (id, shop_id, item_id, kind, quantity, note)
       select $1::uuid, $2::uuid, $3::uuid, 'correction', $4 - s.left, nullif($5, '')
       from (select coalesce(sum(quantity), 0) as left from stock_movements where item_id = $3) s
       where s.left <> $4
       on conflict (id) do nothing`,
      [count.id, member.shopId, count.itemId, count.counted, count.note],
    );
  });

/** Takes an item off the list. Old bills keep it, and its barcode is free again. */
export const archiveItem = (member: Member, itemId: string) =>
  inShop(member, (client) =>
    client.query(
      `update items set archived_at = now(), barcode = null, updated_at = now()
       where id = $1 and archived_at is null`,
      [itemId],
    ),
  );
