import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { applyDecay, petMood } from "@/lib/game/economy";
import type { PetState } from "@/lib/game/species";

/**
 * Server-side game data access. Every function takes the admin client and
 * an already-authenticated userId; ownership is enforced here with
 * `.eq("user_id", userId)` on every query — never trust ids from the body
 * alone (OWASP A01 / IDOR).
 */

export interface PetRow {
  id: string;
  user_id: string;
  species: string;
  name: string;
  hunger: number;
  happiness: number;
  stats_updated_at: string;
  last_fed_at: string | null;
  last_played_at: string | null;
  created_at: string;
}

export interface PetView {
  id: string;
  species: string;
  name: string;
  hunger: number;
  happiness: number;
  mood: PetState;
  lastFedAt: string | null;
  lastPlayedAt: string | null;
  createdAt: string;
}

export function toPetView(row: PetRow, now = new Date()): PetView {
  const stats = applyDecay(
    { hunger: row.hunger, happiness: row.happiness },
    new Date(row.stats_updated_at),
    now
  );
  return {
    id: row.id,
    species: row.species,
    name: row.name,
    hunger: stats.hunger,
    happiness: stats.happiness,
    mood: petMood(stats),
    lastFedAt: row.last_fed_at,
    lastPlayedAt: row.last_played_at,
    createdAt: row.created_at,
  };
}

/** Fetch the user's pet, or a specific pet verified to belong to the user. */
export async function getOwnedPet(
  admin: SupabaseClient,
  userId: string,
  petId?: string
): Promise<PetRow | null> {
  let query = admin.from("pets").select("*").eq("user_id", userId);
  if (petId) query = query.eq("id", petId);
  const { data, error } = await query.maybeSingle();
  if (error) throw error;
  return data as PetRow | null;
}

/**
 * Persist decayed stats + an action's effect in one update, guarded by
 * user_id again at the SQL level.
 */
export async function updatePetStats(
  admin: SupabaseClient,
  userId: string,
  petId: string,
  stats: { hunger: number; happiness: number },
  touch: { fed?: boolean; played?: boolean } = {}
): Promise<void> {
  const nowIso = new Date().toISOString();
  const { error } = await admin
    .from("pets")
    .update({
      hunger: stats.hunger,
      happiness: stats.happiness,
      stats_updated_at: nowIso,
      ...(touch.fed ? { last_fed_at: nowIso } : {}),
      ...(touch.played ? { last_played_at: nowIso } : {}),
    })
    .eq("id", petId)
    .eq("user_id", userId);
  if (error) throw error;
}

export async function getCoins(admin: SupabaseClient, userId: string): Promise<number> {
  const { data, error } = await admin
    .from("profiles")
    .select("coins")
    .eq("id", userId)
    .single();
  if (error) throw error;
  return Number(data.coins);
}

/**
 * Atomically adjust coins and append the ledger row via a single Postgres
 * function (see migration 0002), so balance and ledger can never desync.
 * The idempotency key's unique constraint turns double-submits into a
 * detectable "duplicate"; the coins >= 0 check rejects overdrafts even
 * under concurrent spends.
 */
export async function adjustCoins(
  admin: SupabaseClient,
  args: {
    userId: string;
    delta: number;
    reason: string;
    refId?: string;
    idempotencyKey?: string;
  }
): Promise<{ ok: true; coins: number } | { ok: false; code: "duplicate" | "insufficient" }> {
  const { data, error } = await admin.rpc("adjust_coins_with_ledger", {
    p_user_id: args.userId,
    p_delta: args.delta,
    p_reason: args.reason,
    p_ref_id: args.refId ?? null,
    p_idempotency_key: args.idempotencyKey ?? null,
  });
  if (error) {
    if (error.code === "23505") return { ok: false, code: "duplicate" }; // unique_violation (idempotency)
    if (error.code === "23514") return { ok: false, code: "insufficient" }; // check_violation (coins >= 0)
    throw error;
  }
  return { ok: true, coins: Number(data) };
}
