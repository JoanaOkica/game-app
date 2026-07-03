import { describe, expect, it } from "vitest";
import {
  applyDecay,
  applyItemEffect,
  clampStat,
  HAPPINESS_DECAY_PER_HOUR,
  HUNGER_DECAY_PER_HOUR,
  petMood,
} from "./economy";

describe("clampStat", () => {
  it("clamps to 0..100 and rounds", () => {
    expect(clampStat(-5)).toBe(0);
    expect(clampStat(105)).toBe(100);
    expect(clampStat(49.6)).toBe(50);
  });
});

describe("applyDecay", () => {
  const at = (iso: string) => new Date(iso);

  it("decays by the configured hourly rates", () => {
    const result = applyDecay(
      { hunger: 80, happiness: 80 },
      at("2026-01-01T00:00:00Z"),
      at("2026-01-01T05:00:00Z")
    );
    expect(result.hunger).toBe(80 - HUNGER_DECAY_PER_HOUR * 5);
    expect(result.happiness).toBe(80 - HAPPINESS_DECAY_PER_HOUR * 5);
  });

  it("never goes below zero", () => {
    const result = applyDecay(
      { hunger: 10, happiness: 5 },
      at("2026-01-01T00:00:00Z"),
      at("2026-01-10T00:00:00Z")
    );
    expect(result).toEqual({ hunger: 0, happiness: 0 });
  });

  it("ignores negative elapsed time (clock skew can't heal a pet)", () => {
    const result = applyDecay(
      { hunger: 50, happiness: 50 },
      at("2026-01-02T00:00:00Z"),
      at("2026-01-01T00:00:00Z")
    );
    expect(result).toEqual({ hunger: 50, happiness: 50 });
  });

  it("handles zero elapsed time", () => {
    const now = at("2026-01-01T00:00:00Z");
    expect(applyDecay({ hunger: 42, happiness: 77 }, now, now)).toEqual({
      hunger: 42,
      happiness: 77,
    });
  });
});

describe("applyItemEffect", () => {
  it("adds effects and clamps at 100", () => {
    expect(applyItemEffect({ hunger: 90, happiness: 50 }, { hunger: 40, happiness: 10 })).toEqual({
      hunger: 100,
      happiness: 60,
    });
  });

  it("treats missing effects as zero", () => {
    expect(applyItemEffect({ hunger: 50, happiness: 50 }, {})).toEqual({
      hunger: 50,
      happiness: 50,
    });
  });
});

describe("petMood", () => {
  it("is hungry below the hunger threshold even when happy", () => {
    expect(petMood({ hunger: 20, happiness: 100 })).toBe("hungry");
  });
  it("is happy when well fed and content", () => {
    expect(petMood({ hunger: 80, happiness: 80 })).toBe("happy");
  });
  it("is idle in the middle", () => {
    expect(petMood({ hunger: 50, happiness: 50 })).toBe("idle");
  });
});
