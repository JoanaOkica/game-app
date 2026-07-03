"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { login, signup, type AuthFormState } from "@/lib/auth/actions";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const action = mode === "login" ? login : signup;
  const [state, formAction, pending] = useActionState<AuthFormState, FormData>(action, {});

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {mode === "signup" && (
        <div>
          <Label htmlFor="username">Player name</Label>
          <Input
            id="username"
            name="username"
            required
            minLength={3}
            maxLength={20}
            pattern="[a-zA-Z0-9_]+"
            title="Letters, numbers and underscores only"
            autoComplete="username"
            placeholder="meadow_friend"
          />
        </div>
      )}
      <div>
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="you@example.com"
        />
      </div>
      <div>
        <Label htmlFor="password">Password</Label>
        <Input
          id="password"
          name="password"
          type="password"
          required
          minLength={mode === "signup" ? 10 : 1}
          autoComplete={mode === "signup" ? "new-password" : "current-password"}
          placeholder={mode === "signup" ? "At least 10 characters" : "Your password"}
        />
      </div>

      {state.error && (
        <p role="alert" className="rounded-2xl bg-danger-500/10 px-4 py-3 text-sm font-bold text-danger-500">
          {state.error}
        </p>
      )}
      {state.message && (
        <p role="status" className="rounded-2xl bg-meadow-100 px-4 py-3 text-sm font-bold text-meadow-700">
          {state.message}
        </p>
      )}

      <Button type="submit" disabled={pending} size="lg" className="mt-2">
        {pending ? "One moment..." : mode === "signup" ? "Create account" : "Log in"}
      </Button>

      <p className="text-center text-sm text-ink-500">
        {mode === "signup" ? (
          <>
            Already have a pet?{" "}
            <Link href="/login" className="font-bold text-peach-600 underline">
              Log in
            </Link>
          </>
        ) : (
          <>
            New to the meadow?{" "}
            <Link href="/signup" className="font-bold text-peach-600 underline">
              Sign up
            </Link>
          </>
        )}
      </p>
    </form>
  );
}
