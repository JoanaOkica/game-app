import "server-only";
import { NextResponse } from "next/server";
import type { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { checkRateLimit, clientIp, type RateCategory } from "@/lib/security/rate-limit";
import { logSecurityEvent } from "@/lib/security/events";

/**
 * Shared guard for every state-changing API route. Order matters:
 * origin check (CSRF) → auth → email verified → rate limit → schema
 * validation. Handlers only run with a verified user and a parsed body.
 */

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
  }
}

export function jsonError(status: number, message: string, extra?: Record<string, unknown>) {
  return NextResponse.json({ error: message, ...extra }, { status });
}

/**
 * CSRF defense for JSON API routes: browsers can't send cross-origin
 * requests with a mismatched Origin header silently, and our auth cookie is
 * SameSite=Lax. We additionally require Origin (when present) to match the
 * request host. Next.js Server Actions get this check built in; these JSON
 * routes do it here.
 */
function originAllowed(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true; // non-browser client; cookies won't be attached cross-site anyway
  try {
    const originHost = new URL(origin).host;
    const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
    return originHost === host;
  } catch {
    return false;
  }
}

export interface GuardedContext<T> {
  userId: string;
  body: T;
  ip: string;
}

export async function guardRoute<S extends z.ZodTypeAny>(
  request: Request,
  options: {
    schema: S;
    rateCategory: RateCategory;
  }
): Promise<GuardedContext<z.infer<S>> | NextResponse> {
  const ip = clientIp(request);

  if (!originAllowed(request)) {
    return jsonError(403, "Cross-origin request rejected");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return jsonError(401, "Not signed in");
  }
  if (!user.email_confirmed_at) {
    return jsonError(403, "Please confirm your email before playing");
  }

  const rate = await checkRateLimit(options.rateCategory, user.id);
  if (!rate.allowed) {
    await logSecurityEvent({
      type: "rate_limited",
      userId: user.id,
      ip,
      detail: { category: options.rateCategory, path: new URL(request.url).pathname },
    });
    return jsonError(429, "Slow down a little! Try again shortly.", {
      retryAfterSeconds: rate.retryAfterSeconds,
    });
  }

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return jsonError(400, "Invalid JSON body");
  }
  const parsed = options.schema.safeParse(json);
  if (!parsed.success) {
    await logSecurityEvent({
      type: "invalid_payload",
      userId: user.id,
      ip,
      detail: { path: new URL(request.url).pathname, issues: parsed.error.issues.slice(0, 5) },
    });
    return jsonError(400, parsed.error.issues[0]?.message ?? "Invalid request");
  }

  return { userId: user.id, body: parsed.data, ip };
}

export function isGuardFailure<T>(
  result: GuardedContext<T> | NextResponse
): result is NextResponse {
  return result instanceof NextResponse;
}
