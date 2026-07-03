import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/components/auth-form";
import { MeadowBackground } from "@/components/meadow-background";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-12">
      <MeadowBackground />
      <Card className="relative w-full max-w-md">
        <CardHeader>
          <CardTitle className="text-center text-2xl">Welcome back! 🐾</CardTitle>
        </CardHeader>
        <CardContent>
          {params.error === "confirmation" && (
            <p role="alert" className="mb-4 rounded-2xl bg-danger-500/10 px-4 py-3 text-sm font-bold text-danger-500">
              That confirmation link didn&apos;t work — it may have expired. Try
              logging in, or sign up again to get a new one.
            </p>
          )}
          <Suspense>
            <AuthForm mode="login" />
          </Suspense>
        </CardContent>
      </Card>
    </main>
  );
}
