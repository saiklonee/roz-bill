import type { PhoneCopy } from '../lib/phone/copy.ts';
import { inShop, type Member } from './db.ts';

/** A, B, ... Z, AA, AB, ... */
const letterAt = (index: number): string =>
  (index < 26 ? '' : letterAt(Math.floor(index / 26) - 1)) +
  String.fromCharCode(65 + (index % 26));

/** Everything a phone needs to make bills by itself. No costs, for nobody. */
export const copyForPhone = (member: Member, deviceId: string) =>
  inShop(member, async (client): Promise<PhoneCopy> => {
    // Two new phones at the same moment must not get the same letter.
    await client.query(
      'select pg_advisory_xact_lock(hashtextextended($1, 0))',
      [`devices:${member.shopId}`],
    );
    const { rows: devices } = await client.query<{
      id: string;
      user_id: string;
      letter: string;
    }>('select id, user_id, letter from devices');
    let letter = devices.find(
      (one) => one.id === deviceId && one.user_id === member.userId,
    )?.letter;
    if (letter) {
      await client.query(
        'update devices set last_seen_at = now() where id = $1',
        [deviceId],
      );
    } else {
      letter = letterAt(devices.length);
      await client.query(
        'insert into devices (id, shop_id, user_id, letter) values ($1, $2, $3, $4)',
        [deviceId, member.shopId, member.userId, letter],
      );
    }

    const { rows: numbers } = await client.query<{ last: number | null }>(
      `select max(split_part(number, '-', 2)::int) as last from bills where device_id = $1`,
      [deviceId],
    );
    const { rows: shops } = await client.query<PhoneCopy['shop']>(
      `select name, phone, upi_id as "upiId",
         staff_discount_limit_percent as "staffDiscountPercent" from shops`,
    );
    // Most sold first, so the first screen has what is needed all day.
    const { rows: items } = await client.query<PhoneCopy['items'][number]>(
      `select i.id, i.name, i.barcode, i.unit, i.price_paise as "pricePaise", i.picture,
         i.colour, i.photo_id as "photoId", i.category, coalesce(s.sold, 0) as sold,
         i.counts_stock and coalesce((select sum(m.quantity) from stock_movements m
           where m.shop_id = i.shop_id and m.item_id = i.id), 0) <= 0 as "isOut"
       from items i
       left join (
         select l.item_id, count(*) as sold from bill_items l
         join bills b on b.shop_id = l.shop_id and b.id = l.bill_id
         where b.sold_at > now() - interval '30 days' and b.cancelled_at is null
         group by l.item_id
       ) s on s.item_id = i.id
       where i.archived_at is null`,
    );
    const { rows: customers } = await client.query<
      PhoneCopy['customers'][number]
    >(
      `select c.id, c.name, c.phone, coalesce(sum(u.amount_paise), 0) as "owesPaise"
       from customers c
       left join udhaar_entries u on u.shop_id = c.shop_id and u.customer_id = c.id
       group by c.id`,
    );
    const { rows: days } = await client.query<NonNullable<PhoneCopy['day']>>(
      `select s.shop_day as "shopDay",
         to_char(s.opened_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as "openedAt",
         exists (select from day_closes c
           where c.shop_id = s.shop_id and c.shop_day = s.shop_day) as "isClosed"
       from day_sessions s order by s.shop_day desc limit 1`,
    );
    return {
      letter,
      lastNumber: numbers[0]?.last ?? 0,
      shop: shops[0]!,
      day: days[0] ?? null,
      items,
      customers,
    };
  });

/** A phone may only send as itself. */
export const ownsDevice = (member: Member, deviceId: string) =>
  inShop(member, async (client) => {
    const { rowCount } = await client.query(
      'select from devices where id = $1 and user_id = $2',
      [deviceId, member.userId],
    );
    return !!rowCount;
  });
