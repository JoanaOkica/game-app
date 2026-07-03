"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { loginSchema, signupSchema } from "@/lib/validation/schemas";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { logSecurityEvent } from "@/lib/security/events";

/**
 * Auth server actions. Next.js server actions include built-in Origin
 * checking (CSRF). Rate limiting is per IP+identifier so one household
 * member can't lock out another, but a credential-stuffing bot burning one
 * IP gets cut off fast.
 */

export interface AuthFormState {
  error?: string;
  message?: string;
}

async function authRateKey(identifier: string): Promise<string> {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  return `${ip}:${identifier}`;
}

export async function signup(
  _prev: AuthFormState,
  formData: FormData
): Promise<AuthFormState> {
  const parsed = signupSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    username: formData.get("username"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }
  const { email, password, username } = parsed.data;

  const rate = await checkRateLimit("auth", await authRateKey(email));
  if (!rate.allowed) {
    await logSecurityEvent({ type: "rate_limited", detail: { action: "signup" } });
    return { error: "Too many attempts — please wait a few minutes." };
  }

  const supabase = await createClient();
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { username },
      emailRedirectTo: `${origin}/auth/callback`,
    },
  });
  if (error) {
    await logSecurityEvent({ type: "auth_failure", detail: { action: "signup", code: error.code } });
    // Don't leak whether an email is registered (user enumeration).
    return { error: "Could not create the account. Check your details and try again." };
  }
  return {
    message: "Almost there! Check your email and click the confirmation link to start playing.",
  };
}

export async function login(
  _prev: AuthFormState,
  formData: FormData
): Promise<AuthFormState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { error: "Invalid email or password." };
  }
  const { email, password } = parsed.data;

  const rate = await checkRateLimit("auth", await authRateKey(email));
  if (!rate.allowed) {
    await logSecurityEvent({ type: "rate_limited", detail: { action: "login" } });
    return { error: "Too many attempts — please wait a few minutes before trying again." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    await logSecurityEvent({ type: "auth_failure", detail: { action: "login", code: error.code } });
    // Same message for wrong password / unknown email / unconfirmed —
    // no user enumeration. Unconfirmed users get a hint after login fails.
    return { error: "Invalid email or password, or email not yet confirmed." };
  }
  redirect("/home");
}

export async function logout(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
