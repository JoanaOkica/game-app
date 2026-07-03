import { NextResponse } from "next/server";
import { guardRoute, isGuardFailure, jsonError } from "@/lib/api/guard";
import { minigameCompleteSchema } from "@/lib/validation/schemas";
import { createAdminClient } from "@/lib/supabase/admin";
import { getValidator } from "@/lib/game/minigames/registry";
import { adjustCoins } from "@/lib/game/service";
import { flagAnomalousEarnings, logSecurityEvent } from "@/lib/security/events";

/**
 * Reward-granting endpoint: tight rate category, server-computed reward.
 * The client submits raw gameplay events; the per-game validator decides
 * what (if anything) they are worth.
 */
export async function POST(request: Request) {
  const guard = await guardRoute(request, {
    schema: minigameCompleteSchema,
    rateCategory: "reward",
  });
  if (isGuardFailure(guard)) return guard;
  const { userId, body, ip } = guard;

  const admin = createAdminClient();

  // Claim the run atomically: only a 'started' run owned by the caller can
  // transition to scoring, so a run id can never be replayed for coins.
  const { data: run, error: claimError } = await admin
    .from("minigame_runs")
    .update({ status: "completed", completed_at: new Date().toISOString() })
    .eq("id", body.runId)
    .eq("user_id", userId)
    .eq("status", "started")
    .select("id, game_key, started_at")
    .maybeSingle();
  if (claimError) return jsonError(500, "Could not submit the run");
  if (!run) {
    await logSecurityEvent({
      type: "invalid_minigame_run",
      userId,
      ip,
      detail: { runId: body.runId, reason: "not_claimable" },
    });
    return jsonError(409, "This run was already submitted or doesn't exist");
  }

  const validator = getValidator(run.game_key);
  if (!validator) return jsonError(500, "Unknown minigame");

  const serverElapsedMs = Date.now() - new Date(run.started_at).getTime();
  const result = validator.validate(body.events, { serverElapsedMs });

  if (!result.ok) {
    await admin
      .from("minigame_runs")
      .update({ status: "rejected", events: body.events, reject_reason: result.reason })
      .eq("id", run.id);
    await logSecurityEvent({
      type: "invalid_minigame_run",
      userId,
      ip,
      detail: { runId: run.id, reason: result.reason },
    });
    // Friendly message — honest players only hit this on flaky connections.
    return jsonError(422, "We couldn't verify that run, so no coins this time.");
  }

  await admin
    .from("minigame_runs")
    .update({ events: body.events, reward: result.reward })
    .eq("id", run.id);

  let coins: number | undefined;
  if (result.reward > 0) {
    const adjusted = await adjustCoins(admin, {
      userId,
      delta: result.reward,
      reason: "minigame_reward",
      refId: run.id,
      // Run id doubles as the idempotency key: one reward per run, ever.
      idempotencyKey: run.id,
    });
    if (adjusted.ok) coins = adjusted.coins;
    await flagAnomalousEarnings(userId);
  }

  return NextResponse.json({ reward: result.reward, coins });
}
