-- The only places that look across shops. "security definer" means they run with the rights
-- of the owner of the database, so each one checks for itself who is asking.
-- An empty search_path means that nobody can slip in a table with the same name.
-- Stage 9 adds the one that makes a demo shop.

-- The shops of the person who is asking.
create function my_shops()
returns table (shop_id uuid, shop_name text, kind text, role text, name text, language text)
language sql stable security definer set search_path = ''
as $$
  select s.id, s.name, s.kind, m.role, m.name, m.language
  from public.shop_members m
  join public.shops s on s.id = m.shop_id
  where m.user_id = public.app_user_id() and m.removed_at is null
  order by m.created_at, s.id
$$;

-- The shop, its owner and the first phone, or nothing. The ids come from the phone, so
-- sending it twice makes one shop.
create function create_shop(
  new_shop_id uuid, shop_name text, shop_kind text, shop_phone text, shop_upi_id text,
  owner_name text, owner_language text, device_id uuid
) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  asking uuid := public.app_user_id();
begin
  if asking is null then
    raise exception 'Nobody is logged in';
  end if;

  insert into public.shops (id, name, kind, phone, upi_id)
  values (new_shop_id, trim(shop_name), shop_kind, shop_phone, shop_upi_id)
  on conflict (id) do nothing;

  if not found then
    if exists (
      select from public.shop_members m
      where m.shop_id = new_shop_id and m.user_id = asking and m.role = 'owner'
    ) then
      return;
    end if;
    raise exception 'This shop id is taken';
  end if;

  insert into public.shop_members (shop_id, user_id, role, name, language)
  values (new_shop_id, asking, 'owner', owner_name, owner_language);
  insert into public.devices (id, shop_id, user_id, letter)
  values (device_id, new_shop_id, asking, 'A');
end $$;

-- Joins as staff with the link from the owner. It works once. Gives the shop, or null.
create function join_shop(invite_hash text, person_name text, person_language text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  asking uuid := public.app_user_id();
  invite public.invites;
begin
  if asking is null then
    raise exception 'Nobody is logged in';
  end if;

  -- "for update": of two people with the same link, the second waits, and then finds it used.
  select * into invite from public.invites i
  where i.token_hash = invite_hash and i.used_at is null and i.expires_at > now()
  for update;
  if not found then
    return null;
  end if;

  -- Someone who is already in the shop does not use up the link.
  if exists (
    select from public.shop_members m
    where m.shop_id = invite.shop_id and m.user_id = asking and m.removed_at is null
  ) then
    return invite.shop_id;
  end if;

  insert into public.shop_members (shop_id, user_id, role, name, language)
  values (invite.shop_id, asking, 'staff', person_name, person_language)
  on conflict (shop_id, user_id) do update set removed_at = null, role = 'staff';
  update public.invites set used_at = now() where id = invite.id;
  return invite.shop_id;
end $$;

-- Copies the costs of today to a bill. Staff make bills but may not read or write costs.
create function save_bill_costs(of_bill_id uuid) returns void
language sql security definer set search_path = ''
as $$
  insert into public.bill_item_costs (shop_id, bill_item_id, cost_paise)
  select b.shop_id, b.id, c.cost_paise
  from public.bill_items b
  join public.item_costs c on c.shop_id = b.shop_id and c.item_id = b.item_id
  where b.bill_id = of_bill_id and b.shop_id = public.app_shop_id()
  on conflict (shop_id, bill_item_id) do nothing
$$;

-- Deletes a shop with everything in it. Only its owner can.
create function delete_shop(old_shop_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (
    select from public.shop_members m
    where m.shop_id = old_shop_id and m.user_id = public.app_user_id()
      and m.role = 'owner' and m.removed_at is null
  ) then
    raise exception 'Only the owner can delete a shop';
  end if;
  delete from public.shops where id = old_shop_id;
end $$;

-- Numbers for the person who runs RozBill. No names and no sales.
create function admin_totals()
returns table (shops_joined bigint, shops_active bigint, bills_made bigint)
language sql stable security definer set search_path = ''
as $$
  select
    (select count(*) from public.shops where not is_demo),
    (select count(distinct b.shop_id) from public.bills b join public.shops s on s.id = b.shop_id
      where not s.is_demo and b.created_at > now() - interval '7 days'),
    (select count(*) from public.bills b join public.shops s on s.id = b.shop_id where not s.is_demo)
$$;

revoke execute on function
  my_shops(), create_shop(uuid, text, text, text, text, text, text, uuid),
  join_shop(text, text, text), save_bill_costs(uuid), delete_shop(uuid), admin_totals()
  from public;
grant execute on function
  my_shops(), create_shop(uuid, text, text, text, text, text, text, uuid),
  join_shop(text, text, text), save_bill_costs(uuid), delete_shop(uuid), admin_totals()
  to rozbill_app;
