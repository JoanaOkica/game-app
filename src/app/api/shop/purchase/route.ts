import { NextResponse } from "next/server";
import { guardRoute, isGuardFailure, jsonError } from "@/lib/api/guard";
import { purchaseSchema } from "@/lib/validation/schemas";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(request: Request) {
  const guard = await guardRoute(request, { schema: purchaseSchema, rateCategory: "action" });
  if (isGuardFailure(guard)) return guard;
  const { userId, body } = guard;

  const admin = createAdminClient();
  const { data: newBalance, error } = await admin.rpc("purchase_item", {
    p_user_id: userId,
    p_item_id: body.itemId,
    p_quantity: body.quantity,
    p_idempotency_key: body.idempotencyKey,
  });

  if (error) {
    // Duplicate idempotency key = the earlier submit already succeeded.
    if (error.code === "23505") {
      return NextResponse.json({ duplicate: true });
    }
    if (error.code === "23514") {
      return jsonError(400, "Not enough coins!");
    }
    if (error.message?.includes("item not found")) {
      return jsonError(404, "That item doesn't exist");
    }
    return jsonError(500, "Purchase failed, please try again");
  }

  return NextResponse.json({ coins: Number(newBalance) });
}
