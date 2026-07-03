-- Atomic inventory operations, service-role only (execute revoked below).

-- Consume one of an item the user owns. Returns the item's effects, or no
-- row if the user has none — the quantity > 0 predicate makes concurrent
-- double-uses safe.
create function public.consume_inventory_item(
  p_user_id uuid,
  p_item_id uuid
) returns table (name text, kind text, hunger_effect int, happiness_effect int)
language plpgsql
security definer set search_path = public
as $$
declare
  updated int;
begin
  update public.inventory_items
  set quantity = quantity - 1
  where user_id = p_user_id and item_id = p_item_id and quantity > 0;
  get diagnostics updated = row_count;
  if updated = 0 then
    return;
  end if;
  return query
    select i.name, i.kind, i.hunger_effect, i.happiness_effect
    from public.items i where i.id = p_item_id;
end;
$$;

-- Purchase: spend coins (ledger + balance, reusing adjust_coins_with_ledger)
-- and grant inventory in one transaction. Raises on insufficient funds
-- (check_violation) or duplicate idempotency key (unique_violation).
create function public.purchase_item(
  p_user_id uuid,
  p_item_id uuid,
  p_quantity int,
  p_idempotency_key uuid
) returns bigint
language plpgsql
security definer set search_path = public
as $$
declare
  v_price int;
  new_balance bigint;
begin
  if p_quantity < 1 or p_quantity > 10 then
    raise exception 'invalid quantity';
  end if;

  select price into v_price from public.items where id = p_item_id;
  if v_price is null then
    raise exception 'item not found';
  end if;

  new_balance := public.adjust_coins_with_ledger(
    p_user_id, -(v_price * p_quantity)::bigint, 'shop_purchase', p_item_id, p_idempotency_key
  );

  insert into public.inventory_items (user_id, item_id, quantity)
  values (p_user_id, p_item_id, p_quantity)
  on conflict (user_id, item_id)
  do update set quantity = public.inventory_items.quantity + excluded.quantity;

  return new_balance;
end;
$$;

revoke execute on function public.consume_inventory_item from public, anon, authenticated;
revoke execute on function public.purchase_item from public, anon, authenticated;
