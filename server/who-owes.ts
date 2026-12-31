import type { PoolClient } from 'pg';

export interface Owing {
  id: string;
  name: string;
  paise: number;
  /** ISO text, or null when this customer never paid anything back. */
  lastPaidAt: string | null;
}

/**
 * The customers who owe something, the highest first, with the date of their last payment.
 * Nobody saves a balance: it is the sum of all changes, so it can not disagree with them.
 */
export async function whoOwes(client: PoolClient) {
  const { rows } = await client.query<Owing>(
    `select c.id, c.name, sum(u.amount_paise) as paise,
       to_char(max(p.received_at) at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as "lastPaidAt"
     from customers c
     join udhaar_entries u on u.shop_id = c.shop_id and u.customer_id = c.id
     -- At most one payment for each change, so no amount is added twice.
     left join payments p on p.shop_id = u.shop_id and p.id = u.payment_id
     group by c.id
     having sum(u.amount_paise) > 0
     order by paise desc, c.name`,
  );
  return rows;
}
