import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Service-role client. SERVER ONLY — the `server-only` import makes any
 * accidental client-side import a build error. The service role key
 * bypasses RLS, so every call site must do its own auth + ownership
 * checks first (see the API route handlers).
 *
 * Never log this key, never expose it in responses, never prefix its env
 * var with NEXT_PUBLIC_.
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    throw new Error("Supabase admin client is missing configuration");
  }
  return createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
