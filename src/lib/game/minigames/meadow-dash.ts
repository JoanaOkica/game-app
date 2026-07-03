import type { MinigameEvent, MinigameValidator, RunContext, ValidationResult } from "./types";

/**
 * Meadow Dash — endless-runner: the pet runs and jumps over obstacles.
 *
 * Client events: {t, type: "jump"} and {t, type: "cleared"} (obstacle
 * cleared) ending with {t, type: "hit"} when the run ends.
 *
 * Server-side plausibility checks (client input is hostile by default):
 *  - claimed event timeline must fit within the server-measured elapsed time
 *    (small grace for network latency)
 *  - obstacles arrive at most ~1 per 900ms at max game speed, so the
 *    cleared-count is bounded by run duration
 *  - every "cleared" needs a jump shortly before it — no jump, no clear
 *  - timestamps must be non-decreasing
 * Reward: 2 coins per cleared obstacle, capped at 40 per run.
 */
export const MEADOW_DASH_KEY = "meadow_dash";
const COINS_PER_OBSTACLE = 2;
const MAX_REWARD = 40;
const MIN_OBSTACLE_SPACING_MS = 900;
const NETWORK_GRACE_MS = 5_000;
const MIN_RUN_MS = 1_500;
const JUMP_BEFORE_CLEAR_WINDOW_MS = 1_200;

export const meadowDashValidator: MinigameValidator = {
  key: MEADOW_DASH_KEY,
  maxRewardPerRun: MAX_REWARD,
  validate(events: MinigameEvent[], ctx: RunContext): ValidationResult {
    if (ctx.serverElapsedMs < MIN_RUN_MS) {
      return { ok: false, reward: 0, reason: "run_too_short" };
    }
    let prevT = 0;
    let lastJumpT = -Infinity;
    let cleared = 0;
    for (const e of events) {
      if (e.t < prevT) return { ok: false, reward: 0, reason: "events_out_of_order" };
      if (e.t > ctx.serverElapsedMs + NETWORK_GRACE_MS) {
        return { ok: false, reward: 0, reason: "events_exceed_elapsed_time" };
      }
      prevT = e.t;
      if (e.type === "jump") lastJumpT = e.t;
      if (e.type === "cleared") {
        if (e.t - lastJumpT > JUMP_BEFORE_CLEAR_WINDOW_MS) {
          return { ok: false, reward: 0, reason: "clear_without_jump" };
        }
        cleared++;
      }
    }
    const maxPossibleCleared = Math.floor(ctx.serverElapsedMs / MIN_OBSTACLE_SPACING_MS) + 1;
    if (cleared > maxPossibleCleared) {
      return { ok: false, reward: 0, reason: "cleared_count_implausible" };
    }
    return { ok: true, reward: Math.min(cleared * COINS_PER_OBSTACLE, MAX_REWARD) };
  },
};
