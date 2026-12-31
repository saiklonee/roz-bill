-- The items of a shop are only for that shop. Staff see them too: the cost is in item_costs.
-- "using": which rows can be seen, changed or deleted.
-- "with check": how a row must look after adding or changing it, so that nobody can put an
-- item into another shop or move it there.
create policy own_shop on items
  using (shop_id = app_shop_id())
  with check (shop_id = app_shop_id());
