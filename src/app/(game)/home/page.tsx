"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MeadowBackground } from "@/components/meadow-background";
import { PetSprite } from "@/components/pet-sprite";
import { StatBar } from "@/components/stat-bar";
import { useFeed, useMe, usePlay } from "@/lib/api/hooks";
import { getSpecies } from "@/lib/game/species";

export default function PetHomePage() {
  const router = useRouter();
  const { data, isLoading, isError, refetch } = useMe();
  const feed = useFeed();
  const play = usePlay();
  const [reaction, setReaction] = useState<string | null>(null);

  const pet = data?.pet;

  // New players with no pet yet go straight to adoption.
  useEffect(() => {
    if (!isLoading && data && !data.pet) router.replace("/adopt");
  }, [isLoading, data, router]);

  if (isLoading) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-16 text-center" aria-busy>
        <div className="animate-bob mx-auto mb-4 text-6xl">🌼</div>
        <p className="font-display text-xl text-ink-500">Fetching your friend...</p>
      </main>
    );
  }

  if (isError || !data) {
    return (
      <main className="mx-auto max-w-md px-4 py-16 text-center">
        <div className="mb-4 text-6xl">🌧️</div>
        <h1 className="mb-2 text-2xl font-bold">The meadow is foggy</h1>
        <p className="mb-6 text-ink-700">We couldn&apos;t load your pet right now.</p>
        <Button onClick={() => refetch()}>Try again</Button>
      </main>
    );
  }

  if (!pet) return null; // redirecting to /adopt

  const species = getSpecies(pet.species);
  const foodItems = data.inventory.filter((e) => e.item.kind === "food");
  const toyItems = data.inventory.filter((e) => e.item.kind === "toy");

  const burstReaction = (emoji: string) => {
    setReaction(emoji);
    setTimeout(() => setReaction(null), 1200);
  };

  // Onboarding: gentle guided steps until each first action is done.
  const steps = [
    { done: true, label: `Adopt a pet — welcome, ${pet.name}!` },
    { done: Boolean(pet.lastFedAt) || feed.isSuccess, label: "Feed your pet (buy food in the Shop first)" },
    { done: data.minigamesPlayed > 0, label: "Play Meadow Dash once to earn coins" },
  ];
  const showOnboarding = steps.some((s) => !s.done);

  return (
    <main className="relative min-h-[calc(100vh-64px)] overflow-hidden pb-28 md:pb-12">
      <MeadowBackground />
      <div className="relative mx-auto max-w-4xl px-4 pt-8">
        {showOnboarding && (
          <Card className="mb-6 border-meadow-300 bg-meadow-100/90">
            <CardContent className="pt-4">
              <h2 className="mb-2 font-display text-lg font-bold">Getting started 🌱</h2>
              <ol className="space-y-1">
                {steps.map((s) => (
                  <li key={s.label} className={s.done ? "text-ink-500 line-through" : "font-bold text-ink-900"}>
                    {s.done ? "✅" : "⬜"} {s.label}
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        )}

        <div className="grid gap-6 md:grid-cols-[1fr_320px]">
          {/* ------------------------------------------------ pet stage */}
          <Card className="relative overflow-hidden">
            <CardContent className="flex flex-col items-center pt-8">
              <div className="relative">
                <PetSprite
                  species={pet.species}
                  state={pet.mood}
                  alt={`${pet.name} the ${species?.name ?? pet.species}, looking ${pet.mood}`}
                  className="size-48 md:size-56"
                />
                <AnimatePresence>
                  {reaction && (
                    <motion.div
                      key={reaction}
                      initial={{ opacity: 0, y: 10, scale: 0.6 }}
                      animate={{ opacity: 1, y: -30, scale: 1.4 }}
                      exit={{ opacity: 0 }}
                      className="absolute -top-2 left-1/2 -translate-x-1/2 text-4xl"
                      aria-hidden
                    >
                      {reaction}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
              <h1 className="mt-3 text-3xl font-bold">{pet.name}</h1>
              <p className="text-ink-500">
                {species?.name} ·{" "}
                {pet.mood === "happy" ? "feeling great!" : pet.mood === "hungry" ? "getting hungry..." : "doing okay"}
              </p>

              <div className="mt-5 w-full max-w-sm space-y-3">
                <StatBar label="Hunger" value={pet.hunger} icon="🍖" tone="peach" />
                <StatBar label="Happiness" value={pet.happiness} icon="💛" tone="berry" />
              </div>

              <Button
                variant="secondary"
                className="mt-5"
                disabled={play.isPending}
                onClick={() =>
                  play.mutate(
                    { petId: pet.id },
                    { onSuccess: () => burstReaction("💖") }
                  )
                }
              >
                {play.isPending ? "Playing..." : "Play together 🥎"}
              </Button>
            </CardContent>
          </Card>

          {/* ------------------------------------------------ inventory */}
          <Card>
            <CardHeader>
              <CardTitle>Your basket</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {data.inventory.length === 0 ? (
                <div className="rounded-2xl bg-cream-100 p-4 text-center">
                  <p className="mb-3 text-ink-700">
                    Your basket is empty — {pet.name} eyes it hopefully.
                  </p>
                  <Link href="/shop">
                    <Button variant="outline" size="sm">
                      Visit the shop 🛍️
                    </Button>
                  </Link>
                </div>
              ) : (
                <>
                  {[
                    { title: "Food", entries: foodItems, emoji: "🍽️" },
                    { title: "Toys", entries: toyItems, emoji: "🧸" },
                  ]
                    .filter((g) => g.entries.length > 0)
                    .map((group) => (
                      <div key={group.title}>
                        <h3 className="mb-2 text-sm font-bold text-ink-500">
                          {group.emoji} {group.title}
                        </h3>
                        <ul className="space-y-2">
                          {group.entries.map((entry) => (
                            <li key={entry.item.id} className="flex items-center justify-between gap-2">
                              <span className="text-sm font-bold">
                                {entry.item.emoji} {entry.item.name}{" "}
                                <span className="text-ink-300">×{entry.quantity}</span>
                              </span>
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={feed.isPending}
                                onClick={() =>
                                  feed.mutate(
                                    { petId: pet.id, itemId: entry.item.id },
                                    {
                                      onSuccess: () =>
                                        burstReaction(entry.item.kind === "food" ? "😋" : "🤩"),
                                    }
                                  )
                                }
                              >
                                {entry.item.kind === "food" ? "Feed" : "Play"}
                              </Button>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                </>
              )}

              <div className="rounded-2xl bg-sky-100/60 p-4 text-center">
                <p className="mb-2 text-sm text-ink-700">Need more coins?</p>
                <Link href="/play">
                  <Button size="sm">Play Meadow Dash 🎮</Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </main>
  );
}
