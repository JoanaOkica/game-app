import { describe, expect, it } from "vitest";
import {
  adoptSchema,
  feedSchema,
  minigameCompleteSchema,
  petNameSchema,
  purchaseSchema,
  signupSchema,
} from "./schemas";

describe("petNameSchema", () => {
  it("accepts normal and accented names", () => {
    expect(petNameSchema.safeParse("Biscoito").success).toBe(true);
    expect(petNameSchema.safeParse("Zé Pequenino").success).toBe(true);
    expect(petNameSchema.safeParse("D'Artagnan").success).toBe(true);
  });

  it("rejects XSS-shaped and junk input", () => {
    expect(petNameSchema.safeParse("<script>alert(1)</script>").success).toBe(false);
    expect(petNameSchema.safeParse("a").success).toBe(false);
    expect(petNameSchema.safeParse("x".repeat(25)).success).toBe(false);
    expect(petNameSchema.safeParse("name; drop table pets").success).toBe(false);
  });
});

describe("strict schemas reject unknown fields", () => {
  it("adopt", () => {
    expect(
      adoptSchema.safeParse({ species: "dog", name: "Rex", coins: 99999 }).success
    ).toBe(false);
  });
  it("feed", () => {
    const base = {
      petId: crypto.randomUUID(),
      itemId: crypto.randomUUID(),
      idempotencyKey: crypto.randomUUID(),
    };
    expect(feedSchema.safeParse(base).success).toBe(true);
    expect(feedSchema.safeParse({ ...base, hunger: 100 }).success).toBe(false);
  });
});

describe("adoptSchema", () => {
  it("only allows known species", () => {
    expect(adoptSchema.safeParse({ species: "unicorn", name: "Nope" }).success).toBe(false);
    expect(adoptSchema.safeParse({ species: "dragon", name: "Ember" }).success).toBe(true);
  });
});

describe("purchaseSchema", () => {
  const base = { itemId: crypto.randomUUID(), idempotencyKey: crypto.randomUUID() };
  it("bounds quantity", () => {
    expect(purchaseSchema.safeParse({ ...base, quantity: 0 }).success).toBe(false);
    expect(purchaseSchema.safeParse({ ...base, quantity: 11 }).success).toBe(false);
    expect(purchaseSchema.safeParse({ ...base, quantity: 2.5 }).success).toBe(false);
    expect(purchaseSchema.safeParse({ ...base, quantity: 3 }).success).toBe(true);
  });
});

describe("minigameCompleteSchema", () => {
  it("rejects unknown event types and absurd timestamps", () => {
    const runId = crypto.randomUUID();
    expect(
      minigameCompleteSchema.safeParse({
        runId,
        events: [{ t: 100, type: "grant_coins" }],
      }).success
    ).toBe(false);
    expect(
      minigameCompleteSchema.safeParse({
        runId,
        events: [{ t: 10 ** 9, type: "jump" }],
      }).success
    ).toBe(false);
    expect(
      minigameCompleteSchema.safeParse({
        runId,
        events: [{ t: 1000, type: "jump" }],
      }).success
    ).toBe(true);
  });
});

describe("signupSchema", () => {
  it("enforces password length and username charset", () => {
    expect(
      signupSchema.safeParse({ email: "a@b.com", password: "short", username: "joana" }).success
    ).toBe(false);
    expect(
      signupSchema.safeParse({
        email: "a@b.com",
        password: "long-enough-password",
        username: "<img>",
      }).success
    ).toBe(false);
    expect(
      signupSchema.safeParse({
        email: "A@B.com",
        password: "long-enough-password",
        username: "joana_o",
      }).success
    ).toBe(true);
  });
});
