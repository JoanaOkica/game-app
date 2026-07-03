import { describe, expect, it } from "vitest";
import { turmacRollValidator } from "./turmac-roll";
import type { MinigameEvent } from "./types";

function honestRun(collects: number, spacingMs = 500): MinigameEvent[] {
  const events: MinigameEvent[] = [];
  for (let i = 1; i <= collects; i++) {
    events.push({ t: i * spacingMs, type: "collect" });
  }
  return events;
}

describe("turmacRollValidator", () => {
  it("rewards 1 coin per snowflake collected", () => {
    const events = honestRun(12);
    const result = turmacRollValidator.validate(events, { serverElapsedMs: 8_000 });
    expect(result).toEqual({ ok: true, reward: 12 });
  });

  it("caps the reward at 35", () => {
    const events = honestRun(60, 400);
    const result = turmacRollValidator.validate(events, { serverElapsedMs: 30_000 });
    expect(result.ok).toBe(true);
    expect(result.reward).toBe(35);
  });

  it("rejects a run shorter than the minimum duration", () => {
    const result = turmacRollValidator.validate(honestRun(2), { serverElapsedMs: 800 });
    expect(result).toEqual({ ok: false, reward: 0, reason: "run_too_short" });
  });

  it("rejects events claiming more time than actually elapsed", () => {
    const events = honestRun(20, 500);
    const result = turmacRollValidator.validate(events, { serverElapsedMs: 3_000 });
    expect(result).toEqual({ ok: false, reward: 0, reason: "events_exceed_elapsed_time" });
  });

  it("rejects more collects than snowflakes can physically spawn", () => {
    const events: MinigameEvent[] = [];
    for (let i = 0; i < 40; i++) events.push({ t: i * 50, type: "collect" });
    const result = turmacRollValidator.validate(events, { serverElapsedMs: 3_000 });
    expect(result).toEqual({ ok: false, reward: 0, reason: "collect_count_implausible" });
  });

  it("rejects out-of-order timestamps", () => {
    const events: MinigameEvent[] = [
      { t: 2000, type: "collect" },
      { t: 1000, type: "collect" },
    ];
    const result = turmacRollValidator.validate(events, { serverElapsedMs: 5_000 });
    expect(result).toEqual({ ok: false, reward: 0, reason: "events_out_of_order" });
  });

  it("rejects a run claiming more hits than the wipeout threshold allows", () => {
    const events: MinigameEvent[] = [
      { t: 1000, type: "hit" },
      { t: 2000, type: "hit" },
      { t: 3000, type: "hit" },
      { t: 4000, type: "hit" }, // a 4th hit should have ended the run already
    ];
    const result = turmacRollValidator.validate(events, { serverElapsedMs: 5_000 });
    expect(result).toEqual({ ok: false, reward: 0, reason: "hits_exceed_wipeout_threshold" });
  });

  it("accepts a run that wipes out exactly at the hit threshold", () => {
    const events: MinigameEvent[] = [
      { t: 1000, type: "collect" },
      { t: 2000, type: "hit" },
      { t: 3000, type: "collect" },
      { t: 4000, type: "hit" },
      { t: 5000, type: "hit" },
      { t: 5100, type: "wipeout" },
    ];
    const result = turmacRollValidator.validate(events, { serverElapsedMs: 5_500 });
    expect(result).toEqual({ ok: true, reward: 2 });
  });

  it("awards zero (but valid) for a run with no collects", () => {
    const events: MinigameEvent[] = [{ t: 2000, type: "wipeout" }];
    const result = turmacRollValidator.validate(events, { serverElapsedMs: 2_500 });
    expect(result).toEqual({ ok: true, reward: 0 });
  });
});
