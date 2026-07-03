"use client";

import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CurrencyCounter } from "@/components/currency-counter";
import { PetSprite } from "@/components/pet-sprite";
import { StatBar } from "@/components/stat-bar";
import { useMe } from "@/lib/api/hooks";
import { getSpecies } from "@/lib/game/species";
import { createClient } from "@/lib/supabase/client";

interface LedgerRow {
  id: string;
  delta: number;
  reason: string;
  created_at: string;
}

const REASON_LABELS: Record<string, string> = {
  starting_balance: "Welcome gift",
  minigame_reward: "Meadow Dash",
  shop_purchase: "Shop",
  adoption_gift: "Adoption gift",
};

/** Own ledger rows are readable directly under RLS with the anon key. */
function useLedger() {
  return useQuery({
    queryKey: ["ledger"],
    queryFn: async (): Promise<LedgerRow[]> => {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("transactions")
        .select("id, delta, reason, created_at")
        .order("created_at", { ascending: false })
        .limit(15);
      if (error) throw error;
      return data as LedgerRow[];
    },
  });
}

export default function ProfilePage() {
  const { data, isLoading } = useMe();
  const ledger = useLedger();

  if (isLoading) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-16 text-center" aria-busy>
        <div className="animate-bob mx-auto mb-4 text-6xl">🐾</div>
        <p className="font-display text-xl text-ink-500">Loading your profile...</p>
      </main>
    );
  }

  const pet = data?.pet;
  const species = pet ? getSpecies(pet.species) : undefined;

  return (
    <main className="mx-auto max-w-3xl px-4 pb-28 pt-8 md:pb-12">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-4xl font-bold">@{data?.profile.username}</h1>
        {data && <CurrencyCounter value={data.profile.coins} />}
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Your pet</CardTitle>
          </CardHeader>
          <CardContent>
            {pet ? (
              <div className="flex flex-col items-center">
                <PetSprite
                  species={pet.species}
                  state={pet.mood}
                  alt={`${pet.name} the ${species?.name}`}
                  className="size-36"
                />
                <h2 className="mt-2 text-2xl font-bold">{pet.name}</h2>
                <p className="mb-4 text-sm text-ink-500">
                  {species?.name} · adopted{" "}
                  {new Date(pet.createdAt).toLocaleDateString(undefined, {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}
                </p>
                <div className="w-full space-y-3">
                  <StatBar label="Hunger" value={pet.hunger} icon="🍖" tone="peach" />
                  <StatBar label="Happiness" value={pet.happiness} icon="💛" tone="berry" />
                </div>
              </div>
            ) : (
              <p className="text-center text-ink-500">No pet yet — go adopt one!</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Coin history</CardTitle>
          </CardHeader>
          <CardContent>
            {ledger.isLoading && <p className="text-sm text-ink-500">Counting coins...</p>}
            {ledger.isError && (
              <p className="text-sm text-danger-500">Couldn&apos;t load your history right now.</p>
            )}
            {ledger.data?.length === 0 && (
              <p className="text-sm text-ink-500">No transactions yet.</p>
            )}
            <ul className="space-y-2">
              {ledger.data?.map((row) => (
                <li
                  key={row.id}
                  className="flex items-center justify-between border-b border-cream-200 pb-2 text-sm last:border-0"
                >
                  <span className="font-bold text-ink-700">
                    {REASON_LABELS[row.reason] ?? row.reason}
                    <span className="ml-2 font-normal text-ink-300">
                      {new Date(row.created_at).toLocaleDateString()}
                    </span>
                  </span>
                  <span
                    className={`font-display font-bold ${row.delta >= 0 ? "text-meadow-700" : "text-danger-500"}`}
                  >
                    {row.delta >= 0 ? "+" : ""}
                    {row.delta} 🪙
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
