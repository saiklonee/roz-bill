-- The server already refuses these to staff. The database refuses them once more.
alter policy own_shop on shops
  with check (id = app_shop_id() and app_role() = 'owner');
alter policy own_shop on shop_members
  with check (shop_id = app_shop_id() and (app_role() = 'owner' or user_id = app_user_id()));
alter policy own_shop on invites
  using (shop_id = app_shop_id() and app_role() = 'owner')
  with check (shop_id = app_shop_id() and app_role() = 'owner');

-- A new link stops the old one.
grant delete on invites to rozbill_app;

-- The name of the shop for someone who opens a link, before they join. Nothing when it is used or old.
create function invited_shop(invite_hash text) returns text
language sql stable security definer set search_path = ''
as $$
  select s.name from public.invites i join public.shops s on s.id = i.shop_id
  where i.token_hash = invite_hash and i.used_at is null and i.expires_at > now()
    and (s.expires_at is null or s.expires_at > now())
$$;
revoke all on function invited_shop(text) from public;
grant execute on function invited_shop(text) to rozbill_app;

-- "Something wrong?" The page is saved without ids, so it does not say which customer it was.
create table problems (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops (id) on delete cascade,
  role text not null check (role in ('owner', 'staff')),
  page text not null check (length(page) <= 100),
  version text not null check (length(version) <= 20),
  message text not null check (length(message) between 1 and 500),
  created_at timestamptz not null default now()
);
create index on problems (shop_id, created_at);
alter table problems enable row level security;
alter table problems force row level security;
create policy own_shop on problems
  using (shop_id = app_shop_id()) with check (shop_id = app_shop_id());
grant select, insert on problems to rozbill_app;
