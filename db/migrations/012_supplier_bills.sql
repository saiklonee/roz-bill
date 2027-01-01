-- A supplier bill says what the shop pays, so it is for the owner only, like the costs.
alter policy own_shop on supplier_bills
  using (shop_id = app_shop_id() and app_role() = 'owner')
  with check (shop_id = app_shop_id() and app_role() = 'owner');

-- What a supplier calls an item of the shop. The owner chose it once, and the next bill remembers.
create table supplier_names (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops (id) on delete cascade,
  name text not null check (length(name) between 1 and 200),
  item_id uuid not null,
  created_at timestamptz not null default now(),
  unique (shop_id, name),
  foreign key (shop_id, item_id) references items (shop_id, id)
);
alter table supplier_names enable row level security;
alter table supplier_names force row level security;
create policy own_shop on supplier_names
  using (shop_id = app_shop_id() and app_role() = 'owner')
  with check (shop_id = app_shop_id() and app_role() = 'owner');
grant select, insert, update on supplier_names to rozbill_app;
