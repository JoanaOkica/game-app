import Link from "next/link";
import { MeadowBackground } from "@/components/meadow-background";
import { PetSprite } from "@/components/pet-sprite";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { SPECIES } from "@/lib/game/species";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";

export const revalidate = 300; // donation total can be 5 minutes stale

async function getDonationTotalCents(): Promise<number> {
  try {
    // Anon key + RLS public-read policy — no service role needed for this.
    const supabase = createSupabaseClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );
    const { data } = await supabase.from("donation_log").select("amount_cents");
    return (data ?? []).reduce((sum, d) => sum + d.amount_cents, 0);
  } catch {
    return 0; // landing page must render even if the DB is unreachable
  }
}

export default async function LandingPage() {
  const donationCents = await getDonationTotalCents();
  const donationEuros = (donationCents / 100).toLocaleString("en-IE", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: 0,
  });

  return (
    <main>
      {/* ---------------------------------------------------------- hero */}
      <section className="relative min-h-[92vh] overflow-hidden">
        <MeadowBackground />
        <div className="relative mx-auto flex min-h-[92vh] max-w-5xl flex-col items-center justify-center gap-6 px-6 py-16 text-center">
          <h1 className="max-w-2xl text-5xl font-bold leading-tight md:text-6xl">
            Adopt a little friend in <span className="text-peach-500">Petal Meadow</span>
          </h1>
          <p className="max-w-xl text-lg text-ink-700">
            A cozy corner of the internet where you raise a pet, keep it fed and
            happy, play minigames and earn coins — in the warm spirit of the pet
            sites we grew up with.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link href="/signup">
              <Button size="lg">Create your pet 🐾</Button>
            </Link>
            <Link href="/login">
              <Button size="lg" variant="outline">
                I already have one
              </Button>
            </Link>
          </div>

          {/* live preview of the starter species */}
          <div className="mt-6 flex flex-wrap items-end justify-center gap-2 md:gap-4">
            {SPECIES.map((s, i) => (
              <div
                key={s.id}
                className="flex flex-col items-center"
                style={{ animationDelay: `${i * 0.3}s` }}
              >
                <PetSprite
                  species={s.id}
                  alt={`${s.name} — one of the adoptable species`}
                  className="size-20 md:size-28"
                />
                <span className="mt-1 text-xs font-bold text-ink-500">{s.name}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* --------------------------------------------------- how it works */}
      <section className="mx-auto max-w-5xl px-6 py-16">
        <h2 className="mb-8 text-center text-3xl font-bold">How it works</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {[
            {
              emoji: "🏡",
              title: "Adopt",
              text: "Pick one of five starter species and give them a name. They're yours from that moment on.",
            },
            {
              emoji: "🍓",
              title: "Care",
              text: "Hunger and happiness tick down over time — feed, play, and keep your little friend thriving.",
            },
            {
              emoji: "🎮",
              title: "Play & earn",
              text: "Run the Meadow Dash minigame to earn coins, then spend them on treats and toys in the shop.",
            },
          ].map((f) => (
            <Card key={f.title}>
              <CardContent className="pt-5 text-center">
                <div className="mb-2 text-4xl" aria-hidden>
                  {f.emoji}
                </div>
                <h3 className="mb-1 text-xl font-semibold">{f.title}</h3>
                <p className="text-ink-700">{f.text}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* ------------------------------------------------- about creator */}
      <section className="bg-cream-100 px-6 py-16">
        <div className="mx-auto flex max-w-3xl flex-col items-center gap-6 md:flex-row">
          <div className="shrink-0">
            {/* The dog is the creator's avatar species */}
            <PetSprite
              species="dog"
              alt="The creator's in-game avatar, a spotted pup"
              className="size-36"
              bob={false}
            />
          </div>
          <div>
            <h2 className="mb-3 text-3xl font-bold">Hi, I made this 👋</h2>
            {/*
              PLACEHOLDER — Joana: write your own words here. The vibe:
              one person, building a piece of her childhood back to life.
              Warm, first-person, sincere; not company copy.
            */}
            <p className="text-lg leading-relaxed text-ink-700">
              [Your story goes here — who you are, why you loved these games as
              a kid, and why you&apos;re building this one yourself, one evening at a
              time.]
            </p>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------- donations */}
      <section className="px-6 py-16">
        <div className="mx-auto max-w-3xl text-center">
          <h2 className="mb-3 text-3xl font-bold">Real pets need care too 💛</h2>
          <p className="mx-auto mb-6 max-w-xl text-lg text-ink-700">
            Petal Meadow supports an animal welfare organization in Portugal.
            We don&apos;t handle any payments here — if you&apos;d like to help, donate
            to them directly, and we&apos;ll keep an honest running total of what
            this community has raised.
          </p>
          <div className="mb-6 inline-block rounded-blob bg-meadow-100 px-10 py-6">
            <div className="font-display text-4xl font-bold text-meadow-700">
              {donationEuros}
            </div>
            <div className="text-sm font-bold text-ink-500">raised so far</div>
          </div>
          <div>
            {/* PLACEHOLDER — set the real organization name + donation URL */}
            <a
              href="https://example.org/donate"
              target="_blank"
              rel="noopener noreferrer"
            >
              <Button variant="secondary" size="lg">
                Donate directly to [organization] ↗
              </Button>
            </a>
          </div>
        </div>
      </section>

      <footer className="border-t-2 border-cream-200 px-6 py-8 text-center text-sm text-ink-500">
        Made with 🧡 by one person and a lot of nostalgia.
      </footer>
    </main>
  );
}
