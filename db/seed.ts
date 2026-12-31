import type { ClientBase } from 'pg';

/** Always the same ids, so that the tests can use them. */
const id = (group: number, n: number) =>
  `00000000-0000-4000-8000-${String(group * 1000 + n).padStart(12, '0')}`;

const sampleShop = (group: number) => ({
  shop: id(group, 0),
  owner: id(group, 1),
  staff: id(group, 2),
  device: id(group, 3),
  customer: id(group, 4),
  milk: id(group, 5),
  sugar: id(group, 6),
  cashBill: id(group, 7),
  udhaarBill: id(group, 8),
});

export const shopA = sampleShop(1);
export const shopB = sampleShop(2);

/** Two shops with items, customers and bills. All names are invented. */
export async function seed(client: ClientBase) {
  await seedShop(client, shopA, 'Ramesh Kirana', 'Ramesh Patil', 'Suresh');
  await seedShop(client, shopB, 'Lata Dairy', 'Lata Shinde', 'Imran');
}

async function seedShop(
  client: ClientBase,
  ids: typeof shopA,
  name: string,
  owner: string,
  customer: string,
) {
  const insert = (table: string, row: Record<string, unknown>) => {
    // The table and column names are written below. Only the values are parameters.
    const names = Object.keys(row);
    return client.query(
      `insert into ${table} (${names.map((n) => `"${n}"`).join(', ')})
       values (${names.map((_, i) => `$${i + 1}`).join(', ')})`,
      Object.values(row),
    );
  };
  const inShop = (table: string, row: Record<string, unknown>) =>
    insert(table, { shop_id: ids.shop, ...row });
  const shop_day = '2026-12-30';

  const phone = '9000000001';
  await insert('shops', { id: ids.shop, name, kind: 'kirana', phone });
  for (const [user, role, person] of [
    [ids.owner, 'owner', owner],
    [ids.staff, 'staff', `Helper of ${owner}`],
  ] as const) {
    await insert('users', {
      id: user,
      name: person,
      email: `${user}@example.com`,
      emailVerified: true,
    });
    await inShop('shop_members', { user_id: user, role, name: person });
  }
  await inShop('devices', { id: ids.device, user_id: ids.owner, letter: 'A' });
  await inShop('customers', { id: ids.customer, name: customer });
  await inShop('day_sessions', {
    shop_day,
    opening_cash_paise: 50000,
    opened_by: ids.owner,
    opened_at: '2026-12-30T07:12:00+05:30',
  });

  const milk = {
    item_id: ids.milk,
    name: 'Milk 500 ml',
    unit: 'piece',
    price_paise: 3000,
  };
  const sugar = {
    item_id: ids.sugar,
    name: 'Sugar',
    unit: 'kg',
    price_paise: 4800,
  };
  for (const [item, cost_paise, picture, start] of [
    [milk, 2700, 'milk', 40],
    [sugar, 4200, 'sugar', 25000],
  ] as const) {
    const { item_id, ...rest } = item;
    await inShop('items', { id: item_id, ...rest, picture });
    await inShop('item_costs', { item_id, cost_paise });
    await inShop('stock_movements', {
      item_id,
      kind: 'start',
      quantity: start,
    });
  }

  // Two milk for cash, and half a kilo of sugar as udhaar.
  for (const [bill_id, number, item, quantity, total_paise, customer_id] of [
    [ids.cashBill, 'A-1', milk, 2, 6000, null],
    [ids.udhaarBill, 'A-2', sugar, 500, 2400, ids.customer],
  ] as const) {
    await inShop('bills', {
      id: bill_id,
      number,
      device_id: ids.device,
      made_by: ids.owner,
      sold_at: '2026-12-30T18:42:00+05:30',
      shop_day,
      subtotal_paise: total_paise,
      total_paise,
      customer_id,
    });
    await inShop('bill_items', {
      bill_id,
      ...item,
      quantity,
      amount_paise: total_paise,
    });
    await inShop('stock_movements', {
      item_id: item.item_id,
      kind: 'sale',
      quantity: -quantity,
      bill_id,
    });
    if (customer_id) {
      await inShop('udhaar_entries', {
        customer_id,
        kind: 'given',
        amount_paise: total_paise,
        bill_id,
      });
    } else {
      await inShop('payments', {
        kind: 'bill',
        method: 'cash',
        amount_paise: total_paise,
        bill_id,
        shop_day,
      });
    }
  }
  await client.query(
    `insert into bill_item_costs (shop_id, bill_item_id, cost_paise)
     select b.shop_id, b.id, c.cost_paise
     from bill_items b join item_costs c using (shop_id, item_id)
     where b.shop_id = $1`,
    [ids.shop],
  );
}

/** Empties everything. All shop tables hang on these. */
export const reset = (client: ClientBase) =>
  client.query('truncate users, shops, verifications cascade');

/**
 * Marks the live database, so it is safe even if .env points to it by mistake. A comment, because
 * the owner at Neon may not save settings of our own.
 */
export const markAsLive = (client: ClientBase) =>
  client.query(
    `do $$ begin execute format(
       'comment on database %I is ''live''', current_database());
     end $$`,
  );

export async function refuseOnLive(client: ClientBase) {
  const { rows } = await client.query<{ mark: string | null }>(
    `select shobj_description(oid, 'pg_database') as mark
     from pg_database where datname = current_database()`,
  );
  if (rows[0]?.mark === 'live') {
    throw new Error('This is the live database. Nothing was changed.');
  }
}
