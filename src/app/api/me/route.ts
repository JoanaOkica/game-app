import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getOwnedPet, toPetView } from "@/lib/game/service";
import { checkRateLimit, clientIp } from "@/lib/security/rate-limit";
import { jsonError } from "@/lib/api/guard";

/** Read-only snapshot of the signed-in player: profile, pet, inventory. */
export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return jsonError(401, "Not signed in");

  const rate = await checkRateLimit("public", `me:${user.id}:${clientIp(request)}`);
  if (!rate.allowed) return jsonError(429, "Too many requests");

  const admin = createAdminClient();
  const [profileRes, pet, inventoryRes, runsRes] = await Promise.all([
    admin.from("profiles").select("username, coins").eq("id", user.id).single(),
    getOwnedPet(admin, user.id),
    admin
      .from("inventory_items")
      .select("quantity, item:items(id, slug, name, description, kind, price, emoji, hunger_effect, happiness_effect)")
      .eq("user_id", user.id)
      .gt("quantity", 0),
    admin
      .from("minigame_runs")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("status", "completed"),
  ]);

  if (profileRes.error) return jsonError(500, "Could not load your profile");

  return NextResponse.json({
    profile: {
      username: profileRes.data.username,
      coins: Number(profileRes.data.coins),
      emailConfirmed: Boolean(user.email_confirmed_at),
    },
    pet: pet ? toPetView(pet) : null,
    inventory: inventoryRes.data ?? [],
    minigamesPlayed: runsRes.count ?? 0,
  });
}
