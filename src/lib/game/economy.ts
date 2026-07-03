/**
 * Economy constants and pure calculation functions.
 *
 * The earn/spend ratio is designed explicitly (see docs/ECONOMY.md):
 * a decent minigame run earns ~15-30 coins, feeding costs 10-25 coins,
 * and stats decay slowly enough that ~2 short play sessions a day keep a
 * pet happy. Rate limits on the reward endpoint cap earnings at roughly
 * 400 coins/day, so prices can stay stable without inflation sinks yet.
 */

export const STARTING_COINS = 150;

/** Stat bounds. hunger: 0 = starving, 100 = full. happiness: 0-100. */
export const STAT_MIN = 0;
export const STAT_MAX = 100;

/** Decay per hour, applied lazily from timestamps (never client clocks). */
export const HUNGER_DECAY_PER_HOUR = 4;
export const HAPPINESS_DECAY_PER_HOUR = 3;

/** Playing with a pet (free action) — small happiness boost, on cooldown. */
export const PLAY_HAPPINESS_BOOST = 10;
export const PLAY_COOLDOWN_MINUTES = 15;

export function clampStat(value: number): number {
  return Math.max(STAT_MIN, Math.min(STAT_MAX, Math.round(value)));
}

/**
 * Compute current stats from the last persisted values + elapsed time.
 * Pure function of (stats, timestamps) so it is unit-testable and identical
 * wherever it runs. The server persists the result opportunistically on
 * reads/mutations; the client only ever displays what the server returns.
 */
export function applyDecay(
  stats: { hunger: number; happiness: number },
  statsUpdatedAt: Date,
  now: Date
): { hunger: number; happiness: number } {
  const elapsedMs = now.getTime() - statsUpdatedAt.getTime();
  // Negative elapsed time (clock skew) must never *increase* stats.
  const hours = Math.max(0, elapsedMs) / 3_600_000;
  return {
    hunger: clampStat(stats.hunger - HUNGER_DECAY_PER_HOUR * hours),
    happiness: clampStat(stats.happiness - HAPPINESS_DECAY_PER_HOUR * hours),
  };
}

/** Mood used to pick the sprite state; single source of truth. */
export function petMood(stats: { hunger: number; happiness: number }): "happy" | "hungry" | "idle" {
  if (stats.hunger < 35) return "hungry";
  if (stats.happiness >= 70 && stats.hunger >= 60) return "happy";
  return "idle";
}

export interface ItemEffect {
  hunger?: number;
  happiness?: number;
}

/** Result of using a food/toy item on a pet. */
export function applyItemEffect(
  stats: { hunger: number; happiness: number },
  effect: ItemEffect
): { hunger: number; happiness: number } {
  return {
    hunger: clampStat(stats.hunger + (effect.hunger ?? 0)),
    happiness: clampStat(stats.happiness + (effect.happiness ?? 0)),
  };
}

/** Transaction reasons — the append-only ledger only accepts these. */
export const TRANSACTION_REASONS = [
  "starting_balance",
  "minigame_reward",
  "shop_purchase",
  "adoption_gift",
] as const;
export type TransactionReason = (typeof TRANSACTION_REASONS)[number];
