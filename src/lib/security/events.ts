import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

export type SecurityEventType =
  | "auth_failure"
  | "rate_limited"
  | "invalid_minigame_run"
  | "ownership_violation"
  | "anomalous_earnings"
  | "invalid_payload";

/**
 * Append a row to the security_events table for later review. Best-effort:
 * logging must never take down the request path, so failures are swallowed
 * (they'd surface in Supabase logs anyway).
 */
export async function logSecurityEvent(event: {
  type: SecurityEventType;
  userId?: string | null;
  ip?: string;
  detail?: Record<string, unknown>;
}): Promise<void> {
  try {
    const admin = createAdminClient();
    await admin.from("security_events").insert({
      event_type: event.type,
      user_id: event.userId ?? null,
      ip: event.ip ?? null,
      detail: event.detail ?? {},
    });
  } catch {
    // best effort only
  }
}

/**
 * Anomaly check (OWASP A09): flag accounts earning far above what honest
 * minigame play allows. Called after each reward grant; writes an
 * `anomalous_earnings` event for manual review — it does not auto-ban.
 */
export async function flagAnomalousEarnings(userId: string): Promise<void> {
  try {
    const admin = createAdminClient();
    const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
    const { data } = await admin
      .from("transactions")
      .select("delta")
      .eq("user_id", userId)
      .eq("reason", "minigame_reward")
      .gte("created_at", since);
    const earned = (data ?? []).reduce((sum, t) => sum + (t.delta > 0 ? t.delta : 0), 0);
    // 12 runs/hour cap * 40 max reward = absolute ceiling; flag well below it.
    const DAILY_REVIEW_THRESHOLD = 600;
    if (earned > DAILY_REVIEW_THRESHOLD) {
      await logSecurityEvent({
        type: "anomalous_earnings",
        userId,
        detail: { earned_last_24h: earned },
      });
    }
  } catch {
    // best effort only
  }
}
