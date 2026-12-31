create table bills (
  id uuid primary key,
  shop_id uuid not null references shops (id) on delete cascade,
  number text not null,
  device_id uuid not null,
  made_by uuid not null,
  sold_at timestamptz not null,
  shop_day date not null,
  subtotal_paise integer not null check (subtotal_paise >= 0),
  discount_paise integer not null default 0 check (discount_paise between 0 and subtotal_paise),
  round_off_paise integer not null default 0 check (round_off_paise between -50 and 50),
  total_paise integer not null check (total_paise >= 0),
  customer_id uuid,
  cancelled_at timestamptz,
  cancelled_by uuid,
  created_at timestamptz not null default now(),
  unique (shop_id, id),
  unique (shop_id, number),
  check (total_paise = subtotal_paise - discount_paise + round_off_paise),
  -- A total is always full rupees.
  check (total_paise % 100 = 0),
  check ((cancelled_at is null) = (cancelled_by is null)),
  foreign key (shop_id, device_id) references devices (shop_id, id),
  foreign key (shop_id, made_by) references shop_members (shop_id, user_id),
  foreign key (shop_id, cancelled_by) references shop_members (shop_id, user_id),
  foreign key (shop_id, customer_id) references customers (shop_id, id)
);
create index on bills (shop_id, shop_day);

-- Name, unit and price are copies, so that an old bill never changes.
create table bill_items (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops (id) on delete cascade,
  bill_id uuid not null,
  item_id uuid not null,
  name text not null,
  unit text not null check (unit in ('piece', 'kg', 'litre')),
  quantity integer not null check (quantity > 0),
  price_paise integer not null check (price_paise >= 0),
  amount_paise integer not null check (amount_paise >= 0),
  created_at timestamptz not null default now(),
  unique (shop_id, id),
  foreign key (shop_id, bill_id) references bills (shop_id, id),
  foreign key (shop_id, item_id) references items (shop_id, id)
);
create index on bill_items (shop_id, bill_id);

-- What the item cost when the bill reached the server: for one piece, kg or litre.
create table bill_item_costs (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops (id) on delete cascade,
  bill_item_id uuid not null,
  cost_paise integer not null check (cost_paise >= 0),
  created_at timestamptz not null default now(),
  unique (shop_id, bill_item_id),
  foreign key (shop_id, bill_item_id) references bill_items (shop_id, id)
);

create table payments (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops (id) on delete cascade,
  kind text not null check (kind in ('bill', 'udhaar', 'refund')),
  method text not null check (method in ('cash', 'upi')),
  amount_paise integer not null check (amount_paise > 0),
  bill_id uuid,
  customer_id uuid,
  shop_day date not null,
  created_at timestamptz not null default now(),
  unique (shop_id, id),
  check (case when kind = 'udhaar' then customer_id is not null else bill_id is not null end),
  foreign key (shop_id, bill_id) references bills (shop_id, id),
  foreign key (shop_id, customer_id) references customers (shop_id, id)
);
create index on payments (shop_id, shop_day);

-- What a customer owes is the sum of these. "given" adds, the others take away.
create table udhaar_entries (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops (id) on delete cascade,
  customer_id uuid not null,
  kind text not null check (kind in ('given', 'paid', 'cancelled')),
  amount_paise integer not null,
  bill_id uuid,
  payment_id uuid,
  created_at timestamptz not null default now(),
  check (case when kind = 'given' then amount_paise > 0 else amount_paise < 0 end),
  foreign key (shop_id, customer_id) references customers (shop_id, id),
  foreign key (shop_id, bill_id) references bills (shop_id, id),
  foreign key (shop_id, payment_id) references payments (shop_id, id)
);
create index on udhaar_entries (shop_id, customer_id);

create table supplier_bills (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops (id) on delete cascade,
  supplier text,
  bill_number text,
  status text not null default 'to_check' check (status in ('to_check', 'confirmed', 'refused')),
  ai_result jsonb,
  confirmed_result jsonb,
  confirmed_by uuid,
  created_at timestamptz not null default now(),
  unique (shop_id, id),
  check (status <> 'confirmed' or confirmed_by is not null),
  foreign key (shop_id, confirmed_by) references shop_members (shop_id, user_id)
);

-- The stock of an item is the sum of these. It can go below zero.
create table stock_movements (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops (id) on delete cascade,
  item_id uuid not null,
  kind text not null check (kind in ('start', 'sale', 'cancel', 'purchase', 'correction')),
  quantity integer not null check (quantity <> 0),
  bill_id uuid,
  supplier_bill_id uuid,
  note text,
  created_at timestamptz not null default now(),
  check (case kind when 'sale' then quantity < 0 when 'correction' then true else quantity > 0 end),
  foreign key (shop_id, item_id) references items (shop_id, id),
  foreign key (shop_id, bill_id) references bills (shop_id, id),
  foreign key (shop_id, supplier_bill_id) references supplier_bills (shop_id, id)
);
create index on stock_movements (shop_id, item_id);

create table cash_movements (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops (id) on delete cascade,
  direction text not null check (direction in ('in', 'out')),
  amount_paise integer not null check (amount_paise > 0),
  reason text not null,
  shop_day date not null,
  created_at timestamptz not null default now()
);
create index on cash_movements (shop_id, shop_day);

create table day_sessions (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops (id) on delete cascade,
  shop_day date not null,
  opening_cash_paise integer not null check (opening_cash_paise >= 0),
  opened_by uuid not null,
  opened_at timestamptz not null,
  created_at timestamptz not null default now(),
  unique (shop_id, shop_day),
  foreign key (shop_id, opened_by) references shop_members (shop_id, user_id)
);

-- Every count is a new row. The newest one counts.
create table day_closes (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops (id) on delete cascade,
  shop_day date not null,
  counted_paise integer not null check (counted_paise >= 0),
  expected_paise integer not null,
  closed_by uuid not null,
  created_at timestamptz not null default now(),
  foreign key (shop_id, closed_by) references shop_members (shop_id, user_id)
);
create index on day_closes (shop_id, shop_day);

create table ai_uses (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops (id) on delete cascade,
  day date not null,
  photos integer not null default 0 check (photos >= 0),
  created_at timestamptz not null default now(),
  unique (shop_id, day)
);

-- Everything a phone sent, with the id from the phone. The same id twice changes nothing.
create table operations (
  id uuid primary key,
  shop_id uuid not null references shops (id) on delete cascade,
  device_id uuid not null,
  kind text not null,
  content_hash text not null,
  result jsonb not null,
  created_at timestamptz not null default now(),
  foreign key (shop_id, device_id) references devices (shop_id, id)
);
