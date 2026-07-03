import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
      <div className="text-7xl" aria-hidden>
        🍂
      </div>
      <h1 className="text-3xl font-bold">This path leads nowhere</h1>
      <p className="max-w-sm text-ink-700">
        Whatever you were looking for isn&apos;t in this part of the meadow.
      </p>
      <Link href="/">
        <Button>Back to the meadow</Button>
      </Link>
    </main>
  );
}
