/**
 * Typed client for the game API, shared by hooks and the minigame page.
 * Every mutation goes through here; nothing writes to Supabase directly
 * from the browser.
 */

import type { PetView } from "@/lib/game/service";

export interface Profile {
  username: string;
  coins: number;
  emailConfirmed: boolean;
}

export interface InventoryEntry {
  quantity: number;
  item: {
    id: string;
    slug: string;
    name: string;
    description: string;
    kind: "food" | "toy";
    price: number;
    emoji: string;
    hunger_effect: number;
    happiness_effect: number;
  };
}

export interface MeResponse {
  profile: Profile;
  pet: PetView | null;
  inventory: InventoryEntry[];
  minigamesPlayed: number;
}

export class ApiClientError extends Error {
  constructor(
    public status: number,
    message: string,
    public retryAfterSeconds?: number
  ) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiClientError(
      res.status,
      (data as { error?: string }).error ?? "Something went wrong",
      (data as { retryAfterSeconds?: number }).retryAfterSeconds
    );
  }
  return data as T;
}

export const api = {
  me: () => request<MeResponse>("/api/me"),

  adopt: (input: { species: string; name: string }) =>
    request<{ pet: PetView }>("/api/pet/adopt", {
      method: "POST",
      body: JSON.stringify(input),
    }),

  feed: (input: { petId: string; itemId: string }) =>
    request<{ pet: PetView; used: { name: string; kind: string } }>("/api/pet/feed", {
      method: "POST",
      body: JSON.stringify({ ...input, idempotencyKey: crypto.randomUUID() }),
    }),

  play: (input: { petId: string }) =>
    request<{ pet: PetView }>("/api/pet/play", {
      method: "POST",
      body: JSON.stringify(input),
    }),

  purchase: (input: { itemId: string; quantity: number }) =>
    request<{ coins?: number; duplicate?: boolean }>("/api/shop/purchase", {
      method: "POST",
      body: JSON.stringify({ ...input, idempotencyKey: crypto.randomUUID() }),
    }),

  minigameStart: (gameKey: string) =>
    request<{ runId: string }>("/api/minigame/start", {
      method: "POST",
      body: JSON.stringify({ gameKey }),
    }),

  minigameComplete: (input: { runId: string; events: { t: number; type: string }[] }) =>
    request<{ reward: number; coins?: number }>("/api/minigame/complete", {
      method: "POST",
      body: JSON.stringify(input),
    }),
};
