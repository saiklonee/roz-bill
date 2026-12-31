import { inShop, type Member } from './db.ts';
import { whoOwes } from './who-owes.ts';

export interface UdhaarChange {
  id: string;
  kind: 'given' | 'paid' | 'cancelled';
  /** With a sign: "given" adds, the others take away. */
  amountPaise: number;
  /** When it happened in the shop. ISO text. */
  at: string;
  billId: string | null;
  billNumber: string | null;
  paymentId: string | null;
  method: 'cash' | 'upi' | null;
}

export const listOwing = (member: Member) => inShop(member, whoOwes);

/** Every change in the udhaar of one customer, the newest first. */
export const listChanges = (member: Member, customerId: string) =>
  inShop(member, async (client) => {
    const { rows } = await client.query<UdhaarChange>(
      `select id, kind, "amountPaise", "billId", "billNumber", "paymentId", method,
         to_char(at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as at
       from (
         select u.id, u.kind, u.amount_paise as "amountPaise", u.bill_id as "billId",
           b.number as "billNumber", u.payment_id as "paymentId", p.method,
           case u.kind when 'given' then b.sold_at when 'paid' then p.received_at
             else u.created_at end as at
         from udhaar_entries u
         left join bills b on b.shop_id = u.shop_id and b.id = u.bill_id
         left join payments p on p.shop_id = u.shop_id and p.id = u.payment_id
         where u.customer_id = $1
       ) change
       order by change.at desc, id`,
      [customerId],
    );
    return rows;
  });
