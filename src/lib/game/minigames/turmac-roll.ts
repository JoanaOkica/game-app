import type { MinigameEvent, MinigameValidator, RunContext, ValidationResult } from "./types";

/**
 * Turmac Roll — a giant snowball rolls downhill on its own; the player
 * switches between three lanes to grab snowflakes and dodge rocks/trees.
 * Unlike Meadow Dash (ends on the first miss), a run tolerates a few hits
 * before it's over — different pacing, same server-authoritative shape.
 *
 * Client events: {t, type: "collect"} for each snowflake grabbed and
 * {t, type: "hit"} for each obstacle struck, ending with
 * {t, type: "wipeout"} when accumulated hits end the run.
 *
 * Server-side plausibility checks (client input is hostile by default):
 *  - claimed event timeline must fit within the server-measured elapsed
 *    time (small grace for network latency)
 *  - timestamps must be non-decreasing
 *  - snowflakes can't be claimed faster than they can physically spawn
 *  - a run can't report more hits than the wipeout threshold allows
 * Reward: 1 coin per snowflake collected, capped at 35 per run.
 */
export const TURMAC_ROLL_KEY = "turmac_roll";
const COINS_PER_COLLECT = 1;
const MAX_REWARD = 35;
const MIN_COLLECT_SPACING_MS = 350;
const MAX_HITS = 3;
const NETWORK_GRACE_MS = 5_000;
const MIN_RUN_MS = 1_500;

export const turmacRollValidator: MinigameValidator = {
  key: TURMAC_ROLL_KEY,
  maxRewardPerRun: MAX_REWARD,
  validate(events: MinigameEvent[], ctx: RunContext): ValidationResult {
    if (ctx.serverElapsedMs < MIN_RUN_MS) {
      return { ok: false, reward: 0, reason: "run_too_short" };
    }
    let prevT = 0;
    let collected = 0;
    let hits = 0;
    for (const e of events) {
      if (e.t < prevT) return { ok: false, reward: 0, reason: "events_out_of_order" };
      if (e.t > ctx.serverElapsedMs + NETWORK_GRACE_MS) {
        return { ok: false, reward: 0, reason: "events_exceed_elapsed_time" };
      }
      prevT = e.t;
      if (e.type === "collect") collected++;
      if (e.type === "hit") {
        hits++;
        if (hits > MAX_HITS) {
          return { ok: false, reward: 0, reason: "hits_exceed_wipeout_threshold" };
        }
      }
    }
    const maxPossibleCollects = Math.floor(ctx.serverElapsedMs / MIN_COLLECT_SPACING_MS) + 1;
    if (collected > maxPossibleCollects) {
      return { ok: false, reward: 0, reason: "collect_count_implausible" };
    }
    return { ok: true, reward: Math.min(collected * COINS_PER_COLLECT, MAX_REWARD) };
  },
};
