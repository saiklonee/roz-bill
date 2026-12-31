import pg, { type PoolClient } from 'pg';
import {
  operationSchema,
  type NewBill,
  type Received,
  type Operation,
  type Refusal,
  type SyncAnswer,
} from '../lib/operations.ts';
import { billTotals } from '../lib/rules/bill-totals.ts';
import { lineAmount, type Unit } from '../lib/rules/money.ts';
import { shopDay } from '../lib/rules/shop-day.ts';
import { inShop, type Member } from './db.ts';
import { hasRoom, hasRoomForBill } from './limits.ts';
import { decide, printOf, type Before } from './seen-before.ts';

/** Stops the transaction. The phone keeps the operation and shows the reason. */
class Refused extends Error {
  readonly reason: Refusal;
  constructor(reason: Refusal) {
    super(reason);
    this.reason = reason;
  }
}

/**
 * Does one thing that a phone sent, in one transaction: all of it or nothing.
 * An id that was here before changes nothing: see seen-before.ts.
 */
export async function runOperation(
  member: Member,
  deviceId: string,
  sent: unknown,
): Promise<SyncAnswer> {
  const checked = operationSchema.safeParse(sent);
  if (!checked.success) {
    const id = (sent as { id?: unknown } | null)?.id;
    return { id: String(id), refused: 'wrongForm' };
  }
  const operation = checked.data;
  try {
    await inShop(member, async (client) => {
      // The same id at the same moment waits here, and then finds the first one done.
      await client.query(
        'select pg_advisory_xact_lock(hashtextextended($1, 0))',
        [operation.id],
      );
      const { rows } = await client.query<Before>(
        'select kind, content_hash from operations where id = $1',
        [operation.id],
      );
      const now = {
        kind: operation.kind,
        // As the phone sent it. What our own checks make of it can change with the next version.
        content_hash: printOf((sent as Operation).content),
      };
      const decision = decide(now, rows[0]);
      if (decision === 'different') throw new Refused('differentContent');
      if (decision === 'same') return;
      await work(client, member, deviceId, operation);
      await client.query(
        `insert into operations (id, shop_id, device_id, kind, content_hash, result)
         values ($1, $2, $3, $4, $5, '{}')`,
        [operation.id, member.shopId, deviceId, now.kind, now.content_hash],
      );
    });
    return { id: operation.id };
  } catch (error) {
    const refused = reasonOf(error);
    // Anything else is our problem, not the bill's. The phone tries again later.
    if (!refused) throw error;
    return { id: operation.id, refused };
  }
}

function reasonOf(error: unknown): Refusal | undefined {
  if (error instanceof Refused) return error.reason;
  if (!(error instanceof pg.DatabaseError)) return undefined;
  if (error.constraint === 'bills_shop_id_number_key') return 'numberTaken';
  // Another shop has this id. This shop can not see that, but the table can.
  if (error.constraint === 'operations_pkey') return 'differentContent';
  if (
    error.constraint === 'bills_shop_id_customer_id_fkey' ||
    error.constraint === 'payments_shop_id_customer_id_fkey'
  ) {
    return 'unknownCustomer';
  }
  return undefined;
}

async function work(
  client: PoolClient,
  member: Member,
  deviceId: string,
  operation: Operation,
) {
  switch (operation.kind) {
    case 'bill.create':
      return createBill(client, member, deviceId, operation.content);
    case 'bill.cancel':
      return cancelBill(client, member, operation.content.billId);
    case 'customer.create': {
      const { id, name, phone } = operation.content;
      if (!(await hasRoom(client, 'customers'))) throw new Refused('tooMany');
      return client.query(
        'insert into customers (id, shop_id, name, phone) values ($1, $2, $3, $4)',
        [id, member.shopId, name, phone],
      );
    }
    case 'customer.phone': {
      const { customerId, phone } = operation.content;
      const { rowCount } = await client.query(
        'update customers set phone = $2 where id = $1',
        [customerId, phone],
      );
      if (!rowCount) throw new Refused('unknownCustomer');
      return;
    }
    case 'udhaar.receive':
      return receiveUdhaar(client, member, operation.content);
    case 'item.quick_add': {
      const { id, name, barcode, unit, pricePaise } = operation.content;
      if (!(await hasRoom(client, 'items'))) throw new Refused('tooMany');
      // Two phones can meet the same new packet. The second one is saved without the barcode,
      // because a bill may already point to it.
      return client.query(
        `insert into items (id, shop_id, name, barcode, unit, price_paise, added_by_staff)
         select $1, $2, $3,
           case when exists (select from items where barcode = $4) then null else $4 end,
           $5, $6, $7`,
        [
          id,
          member.shopId,
          name,
          barcode,
          unit,
          pricePaise,
          member.role === 'staff',
        ],
      );
    }
    case 'day.open': {
      const { openingPaise, openedAt } = operation.content;
      // Two phones can open the same day. The first one counts.
      return client.query(
        `insert into day_sessions (shop_id, shop_day, opening_cash_paise, opened_by, opened_at)
         values ($1, $2, $3, $4, $5) on conflict (shop_id, shop_day) do nothing`,
        [
          member.shopId,
          shopDay(notInFuture(openedAt)),
          openingPaise,
          member.userId,
          openedAt,
        ],
      );
    }
    case 'cash.move': {
      if (member.role !== 'owner') throw new Refused('ownerOnly');
      const { id, direction, reason, note, amountPaise, at } =
        operation.content;
      return client.query(
        `insert into cash_movements (id, shop_id, direction, reason, note, amount_paise, shop_day)
         values ($1, $2, $3, $4, $5, $6, $7)`,
        [
          id,
          member.shopId,
          direction,
          reason,
          note,
          amountPaise,
          shopDay(notInFuture(at)),
        ],
      );
    }
  }
}

const day = 24 * 60 * 60 * 1000;

/** A phone with a wrong date would put things on a day that has not come yet. */
function notInFuture(time: string) {
  const moment = new Date(time);
  if (moment.getTime() > Date.now() + day) throw new Refused('wrongTime');
  return moment;
}

async function createBill(
  client: PoolClient,
  member: Member,
  deviceId: string,
  bill: NewBill,
) {
  const soldAt = notInFuture(bill.soldAt);

  const { rows: items } = await client.query<{
    id: string;
    unit: Unit;
    counts_stock: boolean;
  }>('select id, unit, counts_stock from items where id = any($1)', [
    bill.lines.map((line) => line.itemId),
  ]);
  const itemOf = new Map(items.map((item) => [item.id, item]));
  if (bill.lines.some((l) => itemOf.get(l.itemId)?.unit !== l.unit)) {
    throw new Refused('unknownItem');
  }

  // The price is the one the customer paid. The sums are worked out here again.
  const subtotal = billTotals(bill.lines).subtotalPaise;
  if (bill.discountPaise > subtotal) throw new Refused('wrongTotal');
  const totals = billTotals(bill.lines, bill.discountPaise);
  const paid = bill.cashPaise + bill.upiPaise + bill.udhaarPaise;
  if (totals.totalPaise !== bill.totalPaise || paid !== bill.totalPaise) {
    throw new Refused('wrongTotal');
  }
  if (bill.udhaarPaise > 0 && !bill.customerId) {
    throw new Refused('unknownCustomer');
  }
  if (member.role === 'staff' && bill.discountPaise > 0) {
    const { rows } = await client.query<{ percent: number }>(
      'select staff_discount_limit_percent as percent from shops',
    );
    if (bill.discountPaise * 100 > subtotal * rows[0]!.percent) {
      throw new Refused('tooMuchDiscount');
    }
  }

  const today = shopDay(soldAt);
  if (!(await hasRoomForBill(client, today))) throw new Refused('tooMany');
  await client.query(
    `insert into bills (id, shop_id, number, device_id, made_by, sold_at, shop_day,
       subtotal_paise, discount_paise, round_off_paise, total_paise, customer_id)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
    [
      bill.id,
      member.shopId,
      bill.number,
      deviceId,
      member.userId,
      bill.soldAt,
      today,
      totals.subtotalPaise,
      totals.discountPaise,
      totals.roundOffPaise,
      totals.totalPaise,
      bill.customerId,
    ],
  );
  for (const line of bill.lines) {
    await client.query(
      `insert into bill_items (id, shop_id, bill_id, item_id, name, unit, quantity,
         price_paise, amount_paise)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        line.id,
        member.shopId,
        bill.id,
        line.itemId,
        line.name,
        line.unit,
        line.quantity,
        line.pricePaise,
        lineAmount(line.pricePaise, line.unit, line.quantity),
      ],
    );
    if (itemOf.get(line.itemId)!.counts_stock) {
      await client.query(
        `insert into stock_movements (shop_id, item_id, kind, quantity, bill_id)
         values ($1, $2, 'sale', $3, $4)`,
        [member.shopId, line.itemId, -line.quantity, bill.id],
      );
    }
  }
  await client.query('select save_bill_costs($1)', [bill.id]);
  for (const [method, amount] of [
    ['cash', bill.cashPaise],
    ['upi', bill.upiPaise],
  ] as const) {
    if (amount === 0) continue;
    await client.query(
      `insert into payments (shop_id, kind, method, amount_paise, bill_id, customer_id, shop_day,
         received_at)
       values ($1, 'bill', $2, $3, $4, $5, $6, $7)`,
      [
        member.shopId,
        method,
        amount,
        bill.id,
        bill.customerId,
        today,
        bill.soldAt,
      ],
    );
  }
  if (bill.udhaarPaise > 0) {
    await client.query(
      `insert into udhaar_entries (shop_id, customer_id, kind, amount_paise, bill_id)
       values ($1, $2, 'given', $3, $4)`,
      [member.shopId, bill.customerId, bill.udhaarPaise, bill.id],
    );
  }
}

/**
 * The payment puts the money into the drawer of that day, and the entry lowers the balance.
 * More than the balance is fine: the money is in the shop already, and the phone has asked.
 */
async function receiveUdhaar(
  client: PoolClient,
  member: Member,
  { id, customerId, amountPaise, method, at }: Received,
) {
  await client.query(
    `insert into payments (id, shop_id, kind, method, amount_paise, customer_id, shop_day, received_at)
     values ($1, $2, 'udhaar', $3, $4, $5, $6, $7)`,
    [
      id,
      member.shopId,
      method,
      amountPaise,
      customerId,
      shopDay(notInFuture(at)),
      at,
    ],
  );
  await client.query(
    `insert into udhaar_entries (shop_id, customer_id, kind, amount_paise, payment_id)
     values ($1, $2, 'paid', $3, $4)`,
    [member.shopId, customerId, -amountPaise, id],
  );
}

/** The bill stays. Its stock comes back, the money is given back and the udhaar goes down. */
async function cancelBill(client: PoolClient, member: Member, billId: string) {
  if (member.role !== 'owner') throw new Refused('ownerOnly');
  const { rowCount } = await client.query(
    `update bills set cancelled_at = now(), cancelled_by = $2
     where id = $1 and cancelled_at is null`,
    [billId, member.userId],
  );
  if (!rowCount) {
    const found = await client.query('select from bills where id = $1', [
      billId,
    ]);
    if (!found.rowCount) throw new Refused('unknownBill');
    // Cancelled before, so everything is back already.
    return;
  }
  await client.query(
    `insert into stock_movements (shop_id, item_id, kind, quantity, bill_id)
     select shop_id, item_id, 'cancel', -quantity, bill_id
     from stock_movements where bill_id = $1 and kind = 'sale'`,
    [billId],
  );
  // The money leaves the drawer today, also when the bill is from yesterday.
  await client.query(
    `insert into payments (shop_id, kind, method, amount_paise, bill_id, customer_id, shop_day)
     select shop_id, 'refund', method, amount_paise, bill_id, customer_id, $2
     from payments where bill_id = $1 and kind = 'bill'`,
    [billId, shopDay(new Date())],
  );
  await client.query(
    `insert into udhaar_entries (shop_id, customer_id, kind, amount_paise, bill_id)
     select shop_id, customer_id, 'cancelled', -amount_paise, bill_id
     from udhaar_entries where bill_id = $1 and kind = 'given'`,
    [billId],
  );
}
