-- Small pictures: of a shop, a person or an item. The phone makes them small before sending,
-- so they fit in the database, where the same rules keep the shops apart.
create table pictures (
  id uuid primary key,
  shop_id uuid not null references shops (id) on delete cascade,
  bytes bytea not null check (octet_length(bytes) between 1 and 150000),
  type text not null check (type in ('image/jpeg', 'image/png', 'image/webp')),
  created_at timestamptz not null default now(),
  unique (shop_id, id)
);
alter table pictures enable row level security;
alter table pictures force row level security;
create policy own_shop on pictures
  using (shop_id = app_shop_id()) with check (shop_id = app_shop_id());
-- An old picture is deleted when a new one takes its place.
grant select, insert, delete on pictures to rozbill_app;
-- The owner can also take the cost away again.
grant delete on item_costs to rozbill_app;

alter table shops add photo_id uuid,
  add foreign key (id, photo_id) references pictures (shop_id, id);
alter table shop_members add photo_id uuid,
  add foreign key (shop_id, photo_id) references pictures (shop_id, id);
alter table items add photo_id uuid,
  add foreign key (shop_id, photo_id) references pictures (shop_id, id);
grant update (photo_id) on shops, shop_members to rozbill_app;

-- "own" is the drawing in its own colours. The owner can pick another one.
alter table items alter colour set default 'own';
update items set colour = 'own';

-- The same as before, with the two pictures.
drop function my_shops();
create function my_shops()
returns table (
  shop_id uuid, shop_name text, kind text, role text, name text, language text,
  shop_photo_id uuid, person_photo_id uuid
)
language sql stable security definer set search_path = ''
as $$
  select s.id, s.name, s.kind, m.role, m.name, m.language, s.photo_id, m.photo_id
  from public.shop_members m
  join public.shops s on s.id = m.shop_id
  where m.user_id = public.app_user_id() and m.removed_at is null
  order by m.created_at, s.id
$$;
revoke execute on function my_shops() from public;
grant execute on function my_shops() to rozbill_app;
