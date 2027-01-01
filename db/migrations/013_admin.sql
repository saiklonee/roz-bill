-- Three numbers over all real shops, for the person who runs RozBill. The app can not see across
-- shops, and this function gives it no name, no money and nothing of one shop.
create function admin_counts() returns table (shops bigint, active bigint, bills bigint)
language sql stable security definer set search_path = ''
as $$
  select count(*),
    count(*) filter (where exists (select from public.bills b
      where b.shop_id = s.id and b.created_at > now() - interval '7 days')),
    (select count(*) from public.bills b
      join public.shops real on real.id = b.shop_id where not real.is_demo)
  from public.shops s where not s.is_demo
$$;
revoke all on function admin_counts() from public;
grant execute on function admin_counts() to rozbill_app;
