import { NextResponse } from "next/server";
import { guardRoute, isGuardFailure, jsonError } from "@/lib/api/guard";
import { adoptSchema } from "@/lib/validation/schemas";
import { createAdminClient } from "@/lib/supabase/admin";
import { toPetView } from "@/lib/game/service";

export async function POST(request: Request) {
  const guard = await guardRoute(request, { schema: adoptSchema, rateCategory: "action" });
  if (isGuardFailure(guard)) return guard;
  const { userId, body } = guard;

  const admin = createAdminClient();

  // The unique(user_id) constraint is the real gate against double adoption;
  // this pre-check just gives a friendlier error.
  const { data: existing } = await admin
    .from("pets")
    .select("id")
    .eq("user_id", userId)
    .maybeSingle();
  if (existing) {
    return jsonError(409, "You already have a pet — one pet per player for now!");
  }

  const { data: pet, error } = await admin
    .from("pets")
    .insert({ user_id: userId, species: body.species, name: body.name })
    .select("*")
    .single();
  if (error) {
    if (error.code === "23505") {
      return jsonError(409, "You already have a pet — one pet per player for now!");
    }
    return jsonError(500, "Adoption failed, please try again");
  }

  return NextResponse.json({ pet: toPetView(pet) });
}
