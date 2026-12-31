-- When the money changed hands. "created_at" is when the server heard of it, which can be a day
-- later when the phone had no internet.
alter table payments add column received_at timestamptz;
update payments p set received_at = coalesce(
  (select b.sold_at from bills b
   where b.shop_id = p.shop_id and b.id = p.bill_id and p.kind = 'bill'),
  p.created_at);
alter table payments
  alter column received_at set default now(),
  alter column received_at set not null;
