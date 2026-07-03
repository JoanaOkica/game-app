import { NextResponse } from "next/server";
import { guardRoute, isGuardFailure, jsonError } from "@/lib/api/guard";
import { minigameStartSchema } from "@/lib/validation/schemas";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Records the run start server-side so the completion endpoint can measure
 * true elapsed time — the client's clock is never trusted for rewards.
 */
export async function POST(request: Request) {
  const guard = await guardRoute(request, { schema: minigameStartSchema, rateCategory: "action" });
  if (isGuardFailure(guard)) return guard;
  const { userId, body } = guard;

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("minigame_runs")
    .insert({ user_id: userId, game_key: body.gameKey })
    .select("id")
    .single();
  if (error) return jsonError(500, "Could not start the game, please try again");

  return NextResponse.json({ runId: data.id });
}
