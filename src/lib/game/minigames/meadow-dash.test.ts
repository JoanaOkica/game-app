import { describe, expect, it } from "vitest";
import { meadowDashValidator } from "./meadow-dash";
import type { MinigameEvent } from "./types";

/** Build a plausible run: a jump shortly before each cleared obstacle. */
function honestRun(obstacles: number, spacingMs = 1500): MinigameEvent[] {
  const events: MinigameEvent[] = [];
  for (let i = 0; i < obstacles; i++) {
    const clearAt = (i + 1) * spacingMs;
    events.push({ t: clearAt - 400, type: "jump" });
    events.push({ t: clearAt, type: "cleared" });
  }
  events.push({ t: obstacles * spacingMs + 500, type: "hit" });
  return events;
}

describe("meadowDashValidator", () => {
  it("rewards 2 coins per cleared obstacle", () => {
    const events = honestRun(10);
    const result = meadowDashValidator.validate(events, { serverElapsedMs: 20_000 });
    expect(result).toEqual({ ok: true, reward: 20 });
  });

  it("caps the reward at 40", () => {
    const events = honestRun(60, 1500);
    const result = meadowDashValidator.validate(events, { serverElapsedMs: 120_000 });
    expect(result.ok).toBe(true);
    expect(result.reward).toBe(40);
  });

  it("rejects a run shorter than the minimum duration", () => {
    const result = meadowDashValidator.validate(honestRun(3), { serverElapsedMs: 800 });
    expect(result.ok).toBe(false);
    expect(result.reason).toBe("run_too_short");
  });

  it("rejects events that claim more time than actually elapsed", () => {
    // Client claims a 60s timeline but the server only measured 10s.
    const events = honestRun(30, 2000);
    const result = meadowDashValidator.validate(events, { serverElapsedMs: 10_000 });
    expect(result.ok).toBe(false);
    expect(result.reason).toBe("events_exceed_elapsed_time");
  });

  it("rejects more cleared obstacles than the game can physically spawn", () => {
    // 50 clears crammed into 5 seconds of claimed timeline, in order and
    // each preceded by a jump — only the spawn-rate check can catch this.
    const events: MinigameEvent[] = [];
    for (let i = 0; i < 50; i++) {
      events.push({ t: i * 100 + 50, type: "jump" });
      events.push({ t: i * 100 + 100, type: "cleared" });
    }
    const result = meadowDashValidator.validate(events, { serverElapsedMs: 6_000 });
    expect(result.ok).toBe(false);
    expect(result.reason).toBe("cleared_count_implausible");
  });

  it("rejects a cleared obstacle with no jump before it", () => {
    const events: MinigameEvent[] = [
      { t: 1000, type: "jump" },
      { t: 1400, type: "cleared" },
      { t: 4000, type: "cleared" }, // 3s after the only jump
      { t: 4500, type: "hit" },
    ];
    const result = meadowDashValidator.validate(events, { serverElapsedMs: 5_000 });
    expect(result.ok).toBe(false);
    expect(result.reason).toBe("clear_without_jump");
  });

  it("rejects out-of-order timestamps", () => {
    const events: MinigameEvent[] = [
      { t: 2000, type: "jump" },
      { t: 1000, type: "cleared" },
    ];
    const result = meadowDashValidator.validate(events, { serverElapsedMs: 5_000 });
    expect(result.ok).toBe(false);
    expect(result.reason).toBe("events_out_of_order");
  });

  it("awards zero (but valid) for a run with no cleared obstacles", () => {
    const events: MinigameEvent[] = [{ t: 2000, type: "hit" }];
    const result = meadowDashValidator.validate(events, { serverElapsedMs: 2_500 });
    expect(result).toEqual({ ok: true, reward: 0 });
  });
});
