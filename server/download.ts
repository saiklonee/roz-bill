import { inShop, type Member } from './db.ts';

// "Download my data": every list as a CSV file, so that a shop can leave whenever it wants.
// The names of the columns are English in both languages, like the names in a database.

const rupees = (paise: string) =>
  `to_char(${paise} / 100.0, 'FM9999999990.00')`;
const time = (moment: string) =>
  `to_char(${moment} at time zone 'Asia/Kolkata', 'YYYY-MM-DD HH24:MI')`;
/** Pieces, or kg and litres with a point. */
const quantity = (unit: string, amount: string) =>
  `case when ${unit} = 'piece' then ${amount}::text
     else to_char(${amount} / 1000.0, 'FM9999999990.000') end`;

const lists = {
  bills: `
    select b.number as bill, ${time('b.sold_at')} as sold_at, b.shop_day::text as shop_day,
      c.name as customer, m.name as made_by, ${rupees('b.subtotal_paise')} as subtotal,
      ${rupees('b.discount_paise')} as discount, ${rupees('b.round_off_paise')} as round_off,
      ${rupees('b.total_paise')} as total,
      (select ${rupees('coalesce(sum(p.amount_paise), 0)')} from payments p
        where p.shop_id = b.shop_id and p.bill_id = b.id and p.kind = 'bill'
          and p.method = 'cash') as cash,
      (select ${rupees('coalesce(sum(p.amount_paise), 0)')} from payments p
        where p.shop_id = b.shop_id and p.bill_id = b.id and p.kind = 'bill'
          and p.method = 'upi') as upi,
      (select ${rupees('coalesce(sum(u.amount_paise), 0)')} from udhaar_entries u
        where u.shop_id = b.shop_id and u.bill_id = b.id and u.kind = 'given') as udhaar,
      ${time('b.cancelled_at')} as cancelled_at
    from bills b
    join shop_members m on m.shop_id = b.shop_id and m.user_id = b.made_by
    left join customers c on c.shop_id = b.shop_id and c.id = b.customer_id
    order by b.sold_at, b.number`,
  'bill-items': `
    select b.number as bill, l.name as item, ${quantity('l.unit', 'l.quantity')} as quantity,
      l.unit, ${rupees('l.price_paise')} as price, ${rupees('l.amount_paise')} as amount,
      ${rupees('k.cost_paise')} as cost
    from bill_items l
    join bills b on b.shop_id = l.shop_id and b.id = l.bill_id
    left join bill_item_costs k on k.shop_id = l.shop_id and k.bill_item_id = l.id
    order by b.sold_at, b.number, l.name`,
  items: `
    select i.name, i.category, i.barcode, i.unit, ${rupees('i.price_paise')} as price,
      ${rupees('k.cost_paise')} as cost,
      case when i.counts_stock then ${quantity(
        'i.unit',
        `coalesce((select sum(s.quantity) from stock_movements s
          where s.shop_id = i.shop_id and s.item_id = i.id), 0)`,
      )} end as stock,
      ${time('i.archived_at')} as removed_at
    from items i
    left join item_costs k on k.shop_id = i.shop_id and k.item_id = i.id
    order by lower(i.name), i.id`,
  udhaar: `
    select c.name as customer, c.phone, ${time('coalesce(b.sold_at, p.received_at)')} as at,
      u.kind, ${rupees('u.amount_paise')} as amount, b.number as bill, p.method
    from udhaar_entries u
    join customers c on c.shop_id = u.shop_id and c.id = u.customer_id
    left join bills b on b.shop_id = u.shop_id and b.id = u.bill_id
    left join payments p on p.shop_id = u.shop_id and p.id = u.payment_id
    order by lower(c.name), c.id, u.created_at, u.id`,
};

export type DownloadName = keyof typeof lists;
export const isDownloadName = (name: string): name is DownloadName =>
  Object.hasOwn(lists, name);

export const download = (member: Member, name: DownloadName) => {
  if (member.role !== 'owner') throw new Error('Only for the owner');
  return inShop(member, async (client) => {
    const { fields, rows } = await client.query<(string | null)[]>({
      text: lists[name],
      rowMode: 'array',
    });
    return toCsv([fields.map((field) => field.name), ...rows]);
  });
};

export const toCsv = (rows: (string | null)[][]) =>
  // The mark at the start tells Excel that there can be Hindi in the file.
  '\uFEFF' + rows.map((row) => row.map(cell).join(',') + '\r\n').join('');

function cell(value: string | null) {
  if (value === null) return '';
  // Excel runs a text that starts like this as a formula, and anyone can name a customer so.
  const isFormula =
    /^[=+\-@\t\r]/.test(value) && !/^-?\d+(\.\d+)?$/.test(value);
  const safe = isFormula ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}
