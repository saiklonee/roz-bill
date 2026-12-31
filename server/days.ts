import type { PoolClient } from 'pg';
import type {
  CashCount,
  CashMove,
  DayLine,
  DayView,
  LatestBill,
  NowView,
  QuietPhone,
  SoldItem,
} from '../lib/day.ts';
import { isLow } from '../lib/item.ts';
import { expectedCash } from '../lib/rules/expected-cash.ts';
import { inShop, type Member } from './db.ts';
import { listItems } from './items.ts';

// Sales, profit and cash of the shop days. Only for the owner.

const forOwner = <Result>(
  member: Member,
  work: (client: PoolClient) => Promise<Result>,
) => {
  if (member.role !== 'owner') throw new Error('Only for the owner');
  return inShop(member, work);
};

export const getDay = (member: Member, shopDay: string) =>
  forOwner(member, (client) => readDay(client, shopDay));

/** Saves what was counted, next to what should be there. Every count is a new row. */
export const closeDay = (
  member: Member,
  { shopDay, countedPaise }: { shopDay: string; countedPaise: number },
) =>
  forOwner(member, async (client) => {
    // shortcut: a bill that is being saved in this same moment is in neither number.
    // Take a lock per shop day here and in createBill when a shop ever sees it.
    const { drawer } = await readDay(client, shopDay);
    await client.query(
      `insert into day_closes (shop_id, shop_day, counted_paise, expected_paise, closed_by)
       values ($1, $2, $3, $4, $5)`,
      [
        member.shopId,
        shopDay,
        countedPaise,
        drawer.expectedPaise,
        member.userId,
      ],
    );
    return readDay(client, shopDay);
  });

// The newest count of the day "d". A bill that was sold before the count but reached the server
// after it had its cash in the drawer already. So what was expected then goes up now.
const newestCount = `
  (select json_build_object(
     'countedPaise', c.counted_paise,
     'expectedPaise', c.expected_paise + coalesce((
        select sum(p.amount_paise) from payments p
        join bills b on b.shop_id = p.shop_id and b.id = p.bill_id
        where p.kind = 'bill' and p.method = 'cash' and b.shop_day = c.shop_day
          and b.created_at > c.created_at and b.sold_at <= c.created_at), 0),
     'lateBills', (select count(*) from bills b
        where b.shop_day = c.shop_day and b.created_at > c.created_at))
   from day_closes c where c.shop_day = d.shop_day
   order by c.created_at desc limit 1)`;

/** The days with a bill or an opening, the newest first. */
export const listDays = (member: Member) =>
  forOwner(member, async (client) => {
    const { rows } = await client.query<DayLine>(
      // shortcut: the last 90 days. Add pages when a shop wants to look back further.
      `select d.shop_day as "shopDay", ${newestCount} as count,
         coalesce((select sum(b.total_paise) from bills b
           where b.shop_day = d.shop_day and b.cancelled_at is null), 0) as "salesPaise",
         (select count(*) from bills b
           where b.shop_day = d.shop_day and b.cancelled_at is null) as "billCount"
       from (select shop_day from bills union select shop_day from day_sessions) d
       order by d.shop_day desc limit 90`,
    );
    return rows;
  });

async function readDay(client: PoolClient, shopDay: string): Promise<DayView> {
  const query = async <Row extends object>(sql: string) =>
    (await client.query<Row>(sql, [shopDay])).rows;

  const [day] = await query<{
    openedAt: string | null;
    openingPaise: number;
    count: CashCount | null;
  }>(
    `select ${newestCount} as count, coalesce(s.opening_cash_paise, 0) as "openingPaise",
       to_char(s.opened_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as "openedAt"
     from (select $1::date as shop_day) d left join day_sessions s on s.shop_day = d.shop_day`,
  );
  const [bills] = await query<{ count: number; sales: number; extra: number }>(
    `select count(*) as count, coalesce(sum(total_paise), 0) as sales,
       coalesce(sum(round_off_paise - discount_paise), 0) as extra
     from bills where shop_day = $1 and cancelled_at is null`,
  );
  // A cancelled bill is no sale. Its cash did go into the drawer, and came out as a refund.
  const [paid] = await query<
    Record<'cash' | 'upi' | 'billsCash' | 'refunds' | 'udhaarCash', number>
  >(
    `select coalesce(sum(a) filter (where bill and cash and not cancelled), 0) as cash,
       coalesce(sum(a) filter (where bill and not cash and not cancelled), 0) as upi,
       coalesce(sum(a) filter (where bill and cash), 0) as "billsCash",
       coalesce(sum(a) filter (where kind = 'refund' and cash), 0) as refunds,
       coalesce(sum(a) filter (where kind = 'udhaar' and cash), 0) as "udhaarCash"
     from (select p.kind, p.kind = 'bill' as bill, p.method = 'cash' as cash,
             p.amount_paise as a, b.cancelled_at is not null as cancelled
           from payments p left join bills b on b.shop_id = p.shop_id and b.id = p.bill_id
           where p.shop_day = $1) payment`,
  );
  const [udhaar] = await query<{ given: number }>(
    `select coalesce(sum(u.amount_paise), 0) as given from udhaar_entries u
     join bills b on b.shop_id = u.shop_id and b.id = u.bill_id
     where u.kind = 'given' and b.shop_day = $1 and b.cancelled_at is null`,
  );
  // The cost of a loose item is rounded like its price: see lineAmount.
  const [profit] = await query<{ profit: number | null; without: number }>(
    `select sum(l.amount_paise - case when l.unit = 'piece'
         then c.cost_paise::bigint * l.quantity
         else (c.cost_paise::bigint * l.quantity + 500) / 1000 end)
         filter (where c.id is not null)::bigint as profit,
       count(distinct l.item_id) filter (where c.id is null) as without
     from bill_items l
     join bills b on b.shop_id = l.shop_id and b.id = l.bill_id
     left join bill_item_costs c on c.shop_id = l.shop_id and c.bill_item_id = l.id
     where b.shop_day = $1 and b.cancelled_at is null`,
  );
  // By the number of bills, because pieces and kilos can not be compared.
  const best = await query<SoldItem>(
    `select i.id, i.name, i.picture, i.colour, i.photo_id as "photoId", i.unit,
       sum(l.quantity) as quantity
     from bill_items l
     join bills b on b.shop_id = l.shop_id and b.id = l.bill_id
     join items i on i.shop_id = l.shop_id and i.id = l.item_id
     where b.shop_day = $1 and b.cancelled_at is null
     group by i.id order by count(*) desc, sum(l.amount_paise) desc, i.id limit 4`,
  );
  const latest = await query<LatestBill>(
    `select b.id, b.number, b.total_paise as "totalPaise", c.name as customer,
       to_char(b.sold_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as "soldAt",
       (select count(*) from bill_items l where l.bill_id = b.id) as "itemCount",
       json_build_object(
         'cash', (select coalesce(sum(p.amount_paise), 0) from payments p
           where p.bill_id = b.id and p.kind = 'bill' and p.method = 'cash'),
         'upi', (select coalesce(sum(p.amount_paise), 0) from payments p
           where p.bill_id = b.id and p.kind = 'bill' and p.method = 'upi'),
         'udhaar', (select coalesce(sum(u.amount_paise), 0) from udhaar_entries u
           where u.bill_id = b.id and u.kind = 'given')) as "paidPaise"
     from bills b left join customers c on c.shop_id = b.shop_id and c.id = b.customer_id
     where b.shop_day = $1 and b.cancelled_at is null
     order by b.sold_at desc, b.id limit 8`,
  );
  const moves = await query<CashMove>(
    `select id, direction, reason, note, amount_paise as "amountPaise"
     from cash_movements where shop_day = $1 order by created_at, id`,
  );

  const sum = (direction: CashMove['direction']) =>
    moves
      .filter((move) => move.direction === direction)
      .reduce((total, move) => total + move.amountPaise, 0);
  const cash = {
    openingPaise: day!.openingPaise,
    billsPaise: paid!.billsCash,
    udhaarPaise: paid!.udhaarCash,
    inPaise: sum('in'),
    outPaise: sum('out'),
    refundsPaise: paid!.refunds,
  };
  return {
    shopDay,
    openedAt: day!.openedAt,
    salesPaise: bills!.sales,
    billCount: bills!.count,
    profitPaise: profit!.profit === null ? null : profit!.profit + bills!.extra,
    withoutCost: profit!.without,
    paidPaise: { cash: paid!.cash, upi: paid!.upi, udhaar: udhaar!.given },
    drawer: { ...cash, moves, expectedPaise: expectedCash(cash) },
    best,
    latest,
    count: day!.count,
  };
}

/** What runs low and who owes money, for the page Today. */
export async function getNow(member: Member): Promise<NowView> {
  const items = await listItems(member);
  const owed = await forOwner(member, async (client) => {
    const { rows } = await client.query<{
      id: string;
      name: string;
      paise: number;
    }>(
      `select c.id, c.name, sum(u.amount_paise) as paise
       from customers c
       join udhaar_entries u on u.shop_id = c.shop_id and u.customer_id = c.id
       group by c.id having sum(u.amount_paise) > 0 order by 3 desc, c.name`,
    );
    return rows;
  });
  return {
    low: items
      .filter(isLow)
      .sort((a, b) => a.left - b.left)
      .slice(0, 6)
      // Only these go to the browser, and not the cost.
      .map(({ id, name, picture, colour, photoId, unit, left }) => ({
        id,
        name,
        picture,
        colour,
        photoId,
        unit,
        left,
      })),
    udhaar: {
      totalPaise: owed.reduce((total, one) => total + one.paise, 0),
      customerCount: owed.length,
      most: owed.slice(0, 3),
    },
  };
}

/** Phones that were in use lately but not in the last minutes. They can have bills that wait. */
export const quietPhones = (member: Member) =>
  forOwner(member, async (client) => {
    const { rows } = await client.query<QuietPhone>(
      `select d.letter, m.name as person,
         to_char(d.last_seen_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as "seenAt"
       from devices d
       join shop_members m on m.shop_id = d.shop_id and m.user_id = d.user_id
       where d.last_seen_at between now() - interval '2 days' and now() - interval '10 minutes'
       order by d.last_seen_at desc`,
    );
    return rows;
  });
