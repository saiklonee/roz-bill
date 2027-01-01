import type { PoolClient } from 'pg';
import type { ItemForm } from '../lib/item.ts';
import { matchItem, nameKey } from '../lib/rules/match-item.ts';
import { shopDay } from '../lib/rules/shop-day.ts';
import {
  mostLines,
  type BillToCheck,
  type ConfirmedBill,
  type Reading,
} from '../lib/supplier-bill.ts';
import { inShop, type Member } from './db.ts';
import { writeItem } from './items.ts';

const mostPhotosPerDay = 20;

/**
 * Reads a supplier bill and keeps the answer, which waits for the owner. Stock and costs stay as
 * they are. The id is from the phone: sending the same photo twice reads it once.
 */
export async function readSupplierBill(
  member: Member,
  id: string,
  /** The demo shop gets the saved sample, and only the demo shop. */
  isSample: boolean,
  read: () => Promise<Reading | undefined>,
): Promise<'ready' | 'tooMany' | 'unreadable'> {
  const before = await inShop(member, async (client) => {
    const { rows } = await client.query<{ is_demo: boolean; known: boolean }>(
      `select is_demo, exists (select from supplier_bills where id = $1) as known from shops`,
      [id],
    );
    if (rows[0]!.is_demo !== isSample) throw new Error('Wrong kind of shop');
    if (rows[0]!.known) return 'ready';
    // Counted before the photo is read, so ten photos at the same moment are ten.
    const { rowCount } = await client.query(
      `insert into ai_uses (shop_id, day, photos) values ($1, $2, 1)
       on conflict (shop_id, day) do update set photos = ai_uses.photos + 1
         where ai_uses.photos < $3`,
      [member.shopId, shopDay(new Date()), mostPhotosPerDay],
    );
    return rowCount ? undefined : 'tooMany';
  });
  if (before) return before;

  const reading = await read();
  if (
    !reading?.isReadable ||
    !reading.lines.length ||
    reading.lines.length > mostLines
  ) {
    return 'unreadable';
  }
  await inShop(member, (client) =>
    client.query(
      `insert into supplier_bills (id, shop_id, supplier, bill_number, ai_result)
       values ($1, $2, $3, $4, $5) on conflict (id) do nothing`,
      [
        id,
        member.shopId,
        reading.supplier,
        reading.number,
        JSON.stringify(reading),
      ],
    ),
  );
  return 'ready';
}

/** Another bill of this supplier with this number is in the stock already. */
const seenBefore = `select exists (select from supplier_bills
  where status = 'confirmed' and id::text <> $1 and bill_number <> ''
    and lower(bill_number) = lower($2) and lower(coalesce(supplier, '')) = lower($3)) as seen`;

/** A bill that was read, with the items it probably means. */
export const findSupplierBill = (member: Member, id: string) =>
  inShop(member, async (client): Promise<BillToCheck | undefined> => {
    const { rows } = await client.query<{ status: string; ai_result: Reading }>(
      'select status, ai_result from supplier_bills where id::text = $1',
      [id],
    );
    if (!rows[0]) return undefined;
    const reading = rows[0].ai_result;
    const items = await client.query<{ id: string; name: string }>(
      'select id, name from items where archived_at is null order by created_at, id',
    );
    const names = await client.query<{ name: string; item_id: string }>(
      `select n.name, n.item_id from supplier_names n
       join items i on i.shop_id = n.shop_id and i.id = n.item_id
       where i.archived_at is null`,
    );
    const chosen = new Map(names.rows.map((row) => [row.name, row.item_id]));
    const seen = await client.query<{ seen: boolean }>(seenBefore, [
      id,
      (reading.number ?? '').trim(),
      (reading.supplier ?? '').trim(),
    ]);
    return {
      id,
      isConfirmed: rows[0].status === 'confirmed',
      reading,
      matches: reading.lines.map((line) =>
        matchItem(line.name, items.rows, chosen),
      ),
      seenBefore: seen.rows[0]!.seen,
    };
  });

/**
 * The only way from a supplier bill to the stock: everything in one transaction. The lock makes
 * two confirms go one after the other, and the second one finds nothing to do.
 */
export const confirmSupplierBill = (member: Member, bill: ConfirmedBill) =>
  inShop(member, async (client): Promise<'saved' | 'seenBefore'> => {
    const { rows } = await client.query<{ status: string }>(
      'select status from supplier_bills where id = $1 for update',
      [bill.id],
    );
    if (!rows[0]) throw new Error('No such supplier bill');
    if (rows[0].status === 'confirmed') return 'saved';
    if (!bill.isAgain) {
      const seen = await client.query<{ seen: boolean }>(seenBefore, [
        bill.id,
        bill.number,
        bill.supplier,
      ]);
      if (seen.rows[0]!.seen) return 'seenBefore';
    }
    await client.query(
      `update supplier_bills set status = 'confirmed', confirmed_by = $2, supplier = $3,
         bill_number = $4, confirmed_result = $5
       where id = $1`,
      [
        bill.id,
        member.userId,
        bill.supplier,
        bill.number,
        JSON.stringify(bill),
      ],
    );
    for (const line of bill.lines) await addLine(client, member, bill.id, line);
    return 'saved';
  });

async function addLine(
  client: PoolClient,
  member: Member,
  billId: string,
  line: ConfirmedBill['lines'][0],
) {
  const { itemId, newItem, quantity, costPaise } = line;
  if (newItem) {
    const item: ItemForm = {
      ...newItem,
      id: itemId,
      costPaise,
      barcode: null,
      picture: 'box',
      colour: 'own',
      photoId: null,
      category: null,
      countsStock: true,
      lowAt: null,
      startStock: 0,
    };
    await writeItem(client, member, item);
  }
  const { rows } = await client.query<{ counts_stock: boolean }>(
    'select counts_stock from items where id = $1 and archived_at is null',
    [itemId],
  );
  if (!rows[0]) throw new Error('No such item');
  await client.query(
    `insert into item_costs (shop_id, item_id, cost_paise) values ($1, $2, $3)
     on conflict (shop_id, item_id) do update set cost_paise = excluded.cost_paise`,
    [member.shopId, itemId, costPaise],
  );
  // An item whose stock is not counted only gets its new cost: its sales take nothing off either.
  if (rows[0].counts_stock) {
    await client.query(
      `insert into stock_movements (shop_id, item_id, kind, quantity, supplier_bill_id)
       values ($1, $2, 'purchase', $3, $4)`,
      [member.shopId, itemId, quantity, billId],
    );
  }
  const name = nameKey(line.nameOnBill);
  if (name) {
    await client.query(
      `insert into supplier_names (shop_id, name, item_id) values ($1, $2, $3)
       on conflict (shop_id, name) do update set item_id = excluded.item_id`,
      [member.shopId, name, itemId],
    );
  }
}
