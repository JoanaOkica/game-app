import { NextResponse } from "next/server";
import { guardRoute, isGuardFailure, jsonError } from "@/lib/api/guard";
import { playSchema } from "@/lib/validation/schemas";
import { createAdminClient } from "@/lib/supabase/admin";
import { getOwnedPet, toPetView, updatePetStats } from "@/lib/game/service";
import { clampStat, PLAY_COOLDOWN_MINUTES, PLAY_HAPPINESS_BOOST } from "@/lib/game/economy";
import { logSecurityEvent } from "@/lib/security/events";

/** Free "play with your pet" action — costs time (cooldown), not coins. */
export async function POST(request: Request) {
  const guard = await guardRoute(request, { schema: playSchema, rateCategory: "action" });
  if (isGuardFailure(guard)) return guard;
  const { userId, body, ip } = guard;

  const admin = createAdminClient();
  const pet = await getOwnedPet(admin, userId, body.petId);
  if (!pet) {
    await logSecurityEvent({
      type: "ownership_violation",
      userId,
      ip,
      detail: { resource: "pet", id: body.petId, action: "play" },
    });
    return jsonError(404, "Pet not found");
  }

  // Server-side cooldown from the stored timestamp — client clocks are
  // never consulted.
  if (pet.last_played_at) {
    const elapsedMin = (Date.now() - new Date(pet.last_played_at).getTime()) / 60_000;
    if (elapsedMin < PLAY_COOLDOWN_MINUTES) {
      const wait = Math.ceil(PLAY_COOLDOWN_MINUTES - elapsedMin);
      return jsonError(429, `${pet.name} is tired — try again in ${wait} min`, {
        retryAfterSeconds: wait * 60,
      });
    }
  }

  const current = toPetView(pet);
  const next = {
    hunger: current.hunger,
    happiness: clampStat(current.happiness + PLAY_HAPPINESS_BOOST),
  };
  await updatePetStats(admin, userId, pet.id, next, { played: true });

  return NextResponse.json({ pet: { ...current, ...next, lastPlayedAt: new Date().toISOString() } });
}
