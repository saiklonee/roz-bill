-- A demo shop: a shop of its own for each visitor, for 24 hours and without a Google login.

-- Better Auth's name for someone who tries the demo.
alter table users add column "isAnonymous" boolean not null default false;

-- Which visitor made a demo shop: a print of the internet address, never the address itself.
alter table shops add column visitor text,
  add check (is_demo = (expires_at is not null));

-- How many requests someone made in each minute. "unlogged" is faster, and after a crash of the
-- database it starts empty, which is fine here.
create unlogged table request_counts (
  who text not null,
  minute timestamptz not null,
  count integer not null default 1,
  primary key (who, minute)
);
grant select, insert, update on request_counts to rozbill_app;

-- Deletes only what is over already, so it does no harm when someone calls it too often.
create function delete_old_demos() returns void
language sql security definer set search_path = ''
as $$
  -- "skip locked": when two do this at the same moment, each takes other shops.
  delete from public.shops where id in (
    select id from public.shops where is_demo and expires_at < now() for update skip locked
  );
  delete from public.users u
  where u."isAnonymous" and u."createdAt" < now() - interval '1 day'
    and not exists (select from public.shop_members m where m.user_id = u.id);
  delete from public.request_counts where minute < now() - interval '1 hour';
$$;

-- An empty demo shop with its owner and first phone. The app fills it in the same transaction:
-- see server/demo.ts. Gives the id of the shop. Someone who has one gets that one again, and
-- null means that there are too many.
create function make_demo_shop(
  new_shop_id uuid, shop_name text, shop_phone text, shop_upi_id text,
  owner_name text, owner_language text, device_id uuid, visitor_print text
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  asking uuid := public.app_user_id();
  old_shop_id uuid;
begin
  if asking is null then
    raise exception 'Nobody is logged in';
  end if;
  -- One at a time for each person. Not for everyone: then all would wait for each other, and a
  -- few shops above the limit do no harm.
  perform pg_advisory_xact_lock(hashtextextended('demo:' || asking, 0));
  perform public.delete_old_demos();

  select s.id into old_shop_id
  from public.shop_members m join public.shops s on s.id = m.shop_id
  where m.user_id = asking and m.role = 'owner' and s.is_demo;
  if found then
    return old_shop_id;
  end if;

  -- 100 shops of about 2 MB fit in the free database. Ten for one address, because the people
  -- in one office or college share an address.
  if (select count(*) from public.shops where is_demo) >= 100
    or (select count(*) from public.shops where is_demo and visitor = visitor_print) >= 10 then
    return null;
  end if;

  insert into public.shops (id, name, kind, phone, upi_id, is_demo, expires_at, visitor)
  values (new_shop_id, shop_name, 'kirana', shop_phone, shop_upi_id, true,
    now() + interval '1 day', visitor_print);
  insert into public.shop_members (shop_id, user_id, role, name, language)
  values (new_shop_id, asking, 'owner', owner_name, owner_language);
  insert into public.devices (id, shop_id, user_id, letter)
  values (device_id, new_shop_id, asking, 'A');
  return new_shop_id;
end $$;

-- The same as before, and it says which shop is a demo. One that is over is gone at once, also
-- before it is deleted.
drop function my_shops();
create function my_shops()
returns table (
  shop_id uuid, shop_name text, kind text, role text, name text, language text,
  shop_photo_id uuid, person_photo_id uuid, is_demo boolean
)
language sql stable security definer set search_path = ''
as $$
  select s.id, s.name, s.kind, m.role, m.name, m.language, s.photo_id, m.photo_id, s.is_demo
  from public.shop_members m
  join public.shops s on s.id = m.shop_id
  where m.user_id = public.app_user_id() and m.removed_at is null
    and (s.expires_at is null or s.expires_at > now())
  order by m.created_at, s.id
$$;

-- The same as before, and the logins that belong to no other shop go too.
create or replace function delete_shop(old_shop_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  people uuid[];
begin
  if not exists (
    select from public.shop_members m
    where m.shop_id = old_shop_id and m.user_id = public.app_user_id()
      and m.role = 'owner' and m.removed_at is null
  ) then
    raise exception 'Only the owner can delete a shop';
  end if;
  select array_agg(m.user_id) into people
  from public.shop_members m where m.shop_id = old_shop_id;
  delete from public.shops where id = old_shop_id;
  delete from public.users u where u.id = any(people)
    and not exists (select from public.shop_members m where m.user_id = u.id);
end $$;

revoke execute on function
  my_shops(), delete_old_demos(),
  make_demo_shop(uuid, text, text, text, text, text, uuid, text)
  from public;
grant execute on function
  my_shops(), delete_old_demos(),
  make_demo_shop(uuid, text, text, text, text, text, uuid, text)
  to rozbill_app;
