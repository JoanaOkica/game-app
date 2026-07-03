-- The append-only trigger must not block deleting a *user* (right to
-- erasure): FK cascade deletes run inside the FK's internal trigger, so
-- pg_trigger_depth() > 1 there, while a direct DELETE on the table has
-- depth 1. Updates stay forbidden unconditionally.
create or replace function public.forbid_change()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'DELETE' and pg_trigger_depth() > 1 then
    return old; -- cascade from a parent row (account deletion)
  end if;
  raise exception 'this table is append-only';
end;
$$;
