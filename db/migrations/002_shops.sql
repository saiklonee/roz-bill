-- Money is whole paise, quantity is whole pieces, grams or millilitres.
-- When a shop goes, everything that belongs to it goes too ("on delete cascade").
-- Links between tables include the shop, so a row can never point to another shop.

create table shops (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 60),
  kind text not null check (kind in ('kirana', 'dairy', 'stationery', 'medical', 'vegetables', 'other')),
  phone text not null check (phone ~ '^[6-9][0-9]{9}$'),
  upi_id text check (length(upi_id) <= 100),
  staff_discount_limit_percent integer not null default 0
    check (staff_discount_limit_percent between 0 and 100),
  is_demo boolean not null default false,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

create table shop_members (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops (id) on delete cascade,
  user_id uuid not null references users (id),
  role text not null check (role in ('owner', 'staff')),
  name text not null,
  language text not null default 'en' check (language in ('en', 'hi')),
  removed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (shop_id, user_id)
);
create index on shop_members (user_id);

create table invites (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops (id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create table devices (
  id uuid primary key,
  shop_id uuid not null references shops (id) on delete cascade,
  user_id uuid not null,
  letter text not null check (letter ~ '^[A-Z]{1,2}$'),
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (shop_id, letter),
  unique (shop_id, id),
  foreign key (shop_id, user_id) references shop_members (shop_id, user_id)
);

create table items (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 80),
  barcode text,
  unit text not null default 'piece' check (unit in ('piece', 'kg', 'litre')),
  price_paise integer not null check (price_paise >= 0),
  picture text not null default 'box',
  colour text not null default 'blue',
  counts_stock boolean not null default true,
  low_at integer check (low_at >= 0),
  added_by_staff boolean not null default false,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (shop_id, id),
  unique (shop_id, barcode)
);

-- A table of its own, so that staff can read items and never the cost.
create table item_costs (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops (id) on delete cascade,
  item_id uuid not null,
  cost_paise integer not null check (cost_paise >= 0),
  created_at timestamptz not null default now(),
  unique (shop_id, item_id),
  foreign key (shop_id, item_id) references items (shop_id, id)
);

create table customers (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 80),
  phone text check (phone ~ '^[6-9][0-9]{9}$'),
  created_at timestamptz not null default now(),
  unique (shop_id, id)
);
