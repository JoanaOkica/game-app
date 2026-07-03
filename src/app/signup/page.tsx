import type { Metadata } from "next";
import { AuthForm } from "@/components/auth-form";
import { MeadowBackground } from "@/components/meadow-background";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = { title: "Sign up" };

export default function SignupPage() {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-12">
      <MeadowBackground />
      <Card className="relative w-full max-w-md">
        <CardHeader>
          <CardTitle className="text-center text-2xl">Join Petal Meadow 🌸</CardTitle>
          <p className="text-center text-sm text-ink-500">
            You&apos;ll confirm your email, then adopt your first pet.
          </p>
        </CardHeader>
        <CardContent>
          <AuthForm mode="signup" />
        </CardContent>
      </Card>
    </main>
  );
}
