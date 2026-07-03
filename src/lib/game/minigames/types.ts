/**
 * Minigame reward validation is a registry, not hardcoded to one game,
 * so new minigames can be added by writing one validator and registering it.
 *
 * Flow: client calls /api/minigame/start (server records started_at),
 * plays, then submits raw gameplay *events* to /api/minigame/complete.
 * The validator receives the events plus server-side timing and returns
 * the coins earned — the client never proposes a score or reward.
 */

export interface MinigameEvent {
  /** Milliseconds since the run started, per the client's game clock. */
  t: number;
  type: string;
}

export interface RunContext {
  /** Server-measured elapsed time between start and completion, ms. */
  serverElapsedMs: number;
}

export interface ValidationResult {
  ok: boolean;
  reward: number;
  /** Human-readable reason when ok=false, for the security event log. */
  reason?: string;
}

export interface MinigameValidator {
  key: string;
  /** Hard cap used for anomaly monitoring, independent of the validator. */
  maxRewardPerRun: number;
  validate(events: MinigameEvent[], ctx: RunContext): ValidationResult;
}
