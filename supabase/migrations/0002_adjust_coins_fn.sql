-- Atomic coin adjustment: ledger append + balance update in one transaction,
-- so a crash between the two can never desync the ledger from the balance.
-- Runs as the function owner (service role callers only — RLS gives no
-- table access to anon/authenticated, and execute is revoked from them).
create function public.adjust_coins_with_ledger(
  p_user_id uuid,
  p_delta bigint,
  p_reason text,
  p_ref_id uuid default null,
  p_idempotency_key uuid default null
) returns bigint
language plpgsql
security definer set search_path = public
as $$
declare
  new_balance bigint;
begin
  insert into public.transactions (user_id, delta, reason, ref_id, idempotency_key)
  values (p_user_id, p_delta, p_reason, p_ref_id, p_idempotency_key);

  update public.profiles
  set coins = coins + p_delta
  where id = p_user_id
  returning coins into new_balance;

  if new_balance is null then
    raise exception 'profile not found';
  end if;

  return new_balance;
end;
$$;

revoke execute on function public.adjust_coins_with_ledger from public, anon, authenticated;
