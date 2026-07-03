import { z } from "zod";
import { SPECIES_IDS } from "@/lib/game/species";
import { MINIGAME_KEYS } from "@/lib/game/minigames/registry";

/**
 * Every API route validates its full request body with one of these before
 * any handler logic runs — including fields the UI never sends, since
 * requests don't have to come from our UI. `.strict()` rejects unknown keys.
 */

/**
 * Pet names: letters (incl. accented), digits, spaces, hyphens, apostrophes.
 * Whitelisting on write is the first XSS layer; React's default encoding on
 * render is the second.
 */
export const petNameSchema = z
  .string()
  .trim()
  .min(2, "Name must be at least 2 characters")
  .max(24, "Name must be at most 24 characters")
  .regex(/^[\p{L}\p{N}][\p{L}\p{N} '-]*$/u, "Only letters, numbers, spaces, - and '");

export const usernameSchema = z
  .string()
  .trim()
  .min(3, "At least 3 characters")
  .max(20, "At most 20 characters")
  .regex(/^[a-zA-Z0-9_]+$/, "Only letters, numbers and underscores");

export const signupSchema = z
  .object({
    email: z.string().trim().toLowerCase().email().max(254),
    password: z.string().min(10, "At least 10 characters").max(128),
    username: usernameSchema,
  })
  .strict();

export const loginSchema = z
  .object({
    email: z.string().trim().toLowerCase().email().max(254),
    password: z.string().min(1).max(128),
  })
  .strict();

export const adoptSchema = z
  .object({
    species: z.enum(SPECIES_IDS as [string, ...string[]]),
    name: petNameSchema,
  })
  .strict();

export const feedSchema = z
  .object({
    petId: z.string().uuid(),
    itemId: z.string().uuid(),
    idempotencyKey: z.string().uuid(),
  })
  .strict();

export const playSchema = z
  .object({
    petId: z.string().uuid(),
  })
  .strict();

export const purchaseSchema = z
  .object({
    itemId: z.string().uuid(),
    quantity: z.number().int().min(1).max(10),
    idempotencyKey: z.string().uuid(),
  })
  .strict();

export const minigameStartSchema = z
  .object({
    gameKey: z.enum(MINIGAME_KEYS as [string, ...string[]]),
  })
  .strict();

export const minigameEventSchema = z
  .object({
    t: z.number().int().min(0).max(30 * 60 * 1000), // ≤30min run
    // Union of event types across every registered minigame; each
    // validator only recognizes its own subset (see src/lib/game/minigames).
    type: z.enum(["jump", "cleared", "hit", "collect", "wipeout"]),
  })
  .strict();

export const minigameCompleteSchema = z
  .object({
    runId: z.string().uuid(),
    events: z.array(minigameEventSchema).max(5000),
  })
  .strict();

export type AdoptInput = z.infer<typeof adoptSchema>;
export type FeedInput = z.infer<typeof feedSchema>;
export type PurchaseInput = z.infer<typeof purchaseSchema>;
export type MinigameCompleteInput = z.infer<typeof minigameCompleteSchema>;
