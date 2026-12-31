-- How shops are kept apart. The app connects as rozbill_app. It owns nothing and can not
-- skip row-level security. The command db:migrate gives it a password (see db/migrate.ts).
do $$
begin
  if not exists (select from pg_roles where rolname = 'rozbill_app') then
    create role rozbill_app nologin;
  end if;
end $$;

-- Who is asking. server/db.ts sets these three at the start of every transaction.
-- When nothing is set they are null, and "shop_id = null" is never true: no rows.
create function app_shop_id() returns uuid language sql stable
  return nullif(current_setting('app.shop_id', true), '')::uuid;
create function app_user_id() returns uuid language sql stable
  return nullif(current_setting('app.user_id', true), '')::uuid;
create function app_role() returns text language sql stable
  return nullif(current_setting('app.role', true), '');

-- Row-level security on every shop table. "force" means also for the owner of the table.
do $$
declare
  shop_table text;
begin
  for shop_table in
    select table_name from information_schema.columns
    where table_schema = 'public' and column_name = 'shop_id'
  loop
    execute format('alter table %I enable row level security', shop_table);
    execute format('alter table %I force row level security', shop_table);
  end loop;
end $$;
alter table shops enable row level security;
alter table shops force row level security;

-- "using" decides which rows can be seen, "with check" which rows can be written.
create policy own_shop on shops
  using (id = app_shop_id()) with check (id = app_shop_id());

-- The policy for "items" is not here: with row-level security on and no policy, nobody can
-- read or write that table. See test/mine/items-policy.test.ts.
do $$
declare
  shop_table text;
begin
  foreach shop_table in array array[
    'shop_members', 'invites', 'devices', 'customers', 'bills', 'bill_items', 'payments',
    'udhaar_entries', 'supplier_bills', 'stock_movements', 'cash_movements',
    'day_sessions', 'day_closes', 'ai_uses', 'operations'
  ] loop
    execute format(
      'create policy own_shop on %I using (shop_id = app_shop_id()) with check (shop_id = app_shop_id())',
      shop_table
    );
  end loop;
end $$;

-- Costs are for the owner only.
create policy own_shop on item_costs
  using (shop_id = app_shop_id() and app_role() = 'owner')
  with check (shop_id = app_shop_id() and app_role() = 'owner');
create policy own_shop on bill_item_costs
  using (shop_id = app_shop_id() and app_role() = 'owner')
  with check (shop_id = app_shop_id() and app_role() = 'owner');

-- What the app may do. It never deletes shop data, and lists of changes only grow.
grant usage on schema public to rozbill_app;
grant select, insert, update, delete on users, sessions, accounts, verifications to rozbill_app;

grant select on shops, shop_members to rozbill_app;
grant update (name, kind, phone, upi_id, staff_discount_limit_percent) on shops to rozbill_app;
grant update (name, language, removed_at) on shop_members to rozbill_app;

grant select, insert on
  invites, devices, items, item_costs, customers, bills, bill_items, bill_item_costs, payments,
  udhaar_entries, supplier_bills, stock_movements, cash_movements, day_sessions, day_closes,
  ai_uses, operations
  to rozbill_app;
grant update on items, item_costs, customers, supplier_bills, ai_uses to rozbill_app;
grant update (last_seen_at) on devices to rozbill_app;
grant update (cancelled_at, cancelled_by) on bills to rozbill_app;
