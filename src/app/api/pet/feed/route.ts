import { NextResponse } from "next/server";
import { guardRoute, isGuardFailure, jsonError } from "@/lib/api/guard";
import { feedSchema } from "@/lib/validation/schemas";
import { createAdminClient } from "@/lib/supabase/admin";
import { getOwnedPet, toPetView, updatePetStats } from "@/lib/game/service";
import { applyItemEffect } from "@/lib/game/economy";
import { logSecurityEvent } from "@/lib/security/events";

/**
 * "Feed" = use one owned food/toy item on your pet. The item must already
 * be in the user's inventory (bought in the shop), so feeding itself costs
 * no coins — the spend happened at purchase time.
 */
export async function POST(request: Request) {
  const guard = await guardRoute(request, { schema: feedSchema, rateCategory: "action" });
  if (isGuardFailure(guard)) return guard;
  const { userId, body, ip } = guard;

  const admin = createAdminClient();

  // Ownership check #1: the pet belongs to the caller.
  const pet = await getOwnedPet(admin, userId, body.petId);
  if (!pet) {
    await logSecurityEvent({
      type: "ownership_violation",
      userId,
      ip,
      detail: { resource: "pet", id: body.petId, action: "feed" },
    });
    return jsonError(404, "Pet not found");
  }

  // Ownership check #2 + atomic decrement: only rows owned by the caller
  // with quantity > 0 are touched, so concurrent double-uses can't go
  // below zero.
  const { data: decremented, error: decError } = await admin
    .rpc("consume_inventory_item", { p_user_id: userId, p_item_id: body.itemId })
    .single();
  if (decError || !decremented) {
    return jsonError(400, "You don't have that item — visit the shop!");
  }
  const item = decremented as {
    name: string;
    hunger_effect: number;
    happiness_effect: number;
    kind: string;
  };

  const current = toPetView(pet);
  const next = applyItemEffect(
    { hunger: current.hunger, happiness: current.happiness },
    { hunger: item.hunger_effect, happiness: item.happiness_effect }
  );
  await updatePetStats(admin, userId, pet.id, next, {
    fed: item.kind === "food",
    played: item.kind === "toy",
  });

  return NextResponse.json({
    pet: { ...current, ...next },
    used: { name: item.name, kind: item.kind },
  });
}
