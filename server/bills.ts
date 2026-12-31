import type { Unit } from '../lib/rules/money.ts';
import { inShop, type Member } from './db.ts';

export interface SavedBill {
  id: string;
  number: string;
  /** ISO text, because it goes to the browser. */
  soldAt: string;
  shopDay: string;
  discountPaise: number;
  roundOffPaise: number;
  totalPaise: number;
  cashPaise: number;
  upiPaise: number;
  udhaarPaise: number;
  customer: string | null;
  customerPhone: string | null;
  madeBy: string;
  cancelled: boolean;
  lines: {
    id: string;
    name: string;
    unit: Unit;
    quantity: number;
    pricePaise: number;
    amountPaise: number;
  }[];
}

export const billsPerPage = 50;

/** The newest bills. "before" is the time of the last bill of the page above. */
export const listBills = (
  member: Member,
  { before, id }: { before?: Date; id?: string } = {},
) =>
  inShop(member, async (client) => {
    const { rows } = await client.query<SavedBill>(
      `select b.id, b.number, b.shop_day as "shopDay",
         to_char(b.sold_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as "soldAt",
         b.discount_paise as "discountPaise", b.round_off_paise as "roundOffPaise",
         b.total_paise as "totalPaise", b.cancelled_at is not null as cancelled,
         c.name as customer, c.phone as "customerPhone", m.name as "madeBy",
         coalesce((select sum(amount_paise) from payments p where p.shop_id = b.shop_id
           and p.bill_id = b.id and p.kind = 'bill' and p.method = 'cash'), 0) as "cashPaise",
         coalesce((select sum(amount_paise) from payments p where p.shop_id = b.shop_id
           and p.bill_id = b.id and p.kind = 'bill' and p.method = 'upi'), 0) as "upiPaise",
         coalesce((select sum(amount_paise) from udhaar_entries u where u.shop_id = b.shop_id
           and u.bill_id = b.id and u.kind = 'given'), 0) as "udhaarPaise",
         (select json_agg(json_build_object('id', l.id, 'name', l.name, 'unit', l.unit,
            'quantity', l.quantity, 'pricePaise', l.price_paise, 'amountPaise', l.amount_paise)
            order by l.created_at, l.name)
          from bill_items l where l.shop_id = b.shop_id and l.bill_id = b.id) as lines
       from bills b
       join shop_members m on m.shop_id = b.shop_id and m.user_id = b.made_by
       left join customers c on c.shop_id = b.shop_id and c.id = b.customer_id
       where ($1::timestamptz is null or b.sold_at < $1) and ($2::uuid is null or b.id = $2)
       order by b.sold_at desc, b.id limit ${billsPerPage}`,
      [before ?? null, id ?? null],
    );
    return rows;
  });

export const findBill = async (member: Member, id: string) =>
  (await listBills(member, { id }))[0];
