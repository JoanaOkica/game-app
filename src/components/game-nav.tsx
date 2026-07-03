"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMe } from "@/lib/api/hooks";
import { CurrencyCounter } from "@/components/currency-counter";
import { logout } from "@/lib/auth/actions";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/home", label: "Home", emoji: "🏡" },
  { href: "/shop", label: "Shop", emoji: "🛍️" },
  { href: "/play", label: "Play", emoji: "🎮" },
  { href: "/profile", label: "Profile", emoji: "🐾" },
];

export function GameNav() {
  const pathname = usePathname();
  const { data } = useMe();

  return (
    <header className="sticky top-0 z-40 border-b-2 border-cream-200 bg-cream-50/90 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-4 py-3">
        <Link href="/home" className="font-display text-xl font-bold text-peach-600">
          Petal Meadow
        </Link>

        <nav aria-label="Game" className="hidden gap-1 md:flex">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={cn(
                "rounded-full px-4 py-2 font-display font-semibold transition-colors",
                pathname === l.href
                  ? "bg-peach-100 text-peach-600"
                  : "text-ink-700 hover:bg-cream-200"
              )}
            >
              <span aria-hidden>{l.emoji}</span> {l.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          {data && <CurrencyCounter value={data.profile.coins} />}
          <form action={logout}>
            <button
              type="submit"
              className="cursor-pointer text-sm font-bold text-ink-500 underline-offset-2 hover:underline"
            >
              Log out
            </button>
          </form>
        </div>
      </div>

      {/* mobile bottom-style tab bar */}
      <nav
        aria-label="Game (mobile)"
        className="fixed inset-x-0 bottom-0 z-40 flex justify-around border-t-2 border-cream-200 bg-cream-50/95 py-1.5 backdrop-blur md:hidden"
      >
        {LINKS.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className={cn(
              "flex min-w-16 flex-col items-center rounded-2xl px-3 py-1.5 text-xs font-bold",
              pathname === l.href ? "bg-peach-100 text-peach-600" : "text-ink-500"
            )}
          >
            <span className="text-xl" aria-hidden>
              {l.emoji}
            </span>
            {l.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
