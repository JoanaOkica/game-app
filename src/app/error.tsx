"use client";

import { Button } from "@/components/ui/button";

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
      <div className="text-7xl" aria-hidden>
        🌧️
      </div>
      <h1 className="text-3xl font-bold">Oh no, a rain cloud</h1>
      <p className="max-w-sm text-ink-700">
        Something went wrong on our side. Your pet is safe — try again in a moment.
      </p>
      <Button onClick={reset}>Try again</Button>
    </main>
  );
}
