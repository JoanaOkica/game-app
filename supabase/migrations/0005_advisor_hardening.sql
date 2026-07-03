-- Fixes from the Supabase security advisor:
-- 1. Trigger functions must not be callable through the REST RPC surface.
revoke execute on function public.handle_new_user from public, anon, authenticated;
revoke execute on function public.forbid_change from public, anon, authenticated;

-- 2. Pin the search_path in forbid_change (mutable search_path warning).
alter function public.forbid_change set search_path = public;

-- 3. The public sprites bucket serves objects by URL without a SELECT
--    policy; the broad policy only enabled listing every file. Drop it.
drop policy "sprites: public read" on storage.objects;
