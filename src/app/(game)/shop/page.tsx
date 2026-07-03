"use client";

import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useMe, usePurchase } from "@/lib/api/hooks";
import { createClient } from "@/lib/supabase/client";

interface ShopItem {
  id: string;
  slug: string;
  name: string;
  description: string;
  kind: "food" | "toy";
  price: number;
  emoji: string;
  hunger_effect: number;
  happiness_effect: number;
}

/** Catalog is public data — read directly with the anon key under RLS. */
function useCatalog() {
  return useQuery({
    queryKey: ["catalog"],
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<ShopItem[]> => {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("items")
        .select("id, slug, name, description, kind, price, emoji, hunger_effect, happiness_effect")
        .order("price");
      if (error) throw error;
      return data as ShopItem[];
    },
  });
}

export default function ShopPage() {
  const { data: items, isLoading, isError, refetch } = useCatalog();
  const { data: me } = useMe();
  const purchase = usePurchase();

  return (
    <main className="mx-auto max-w-4xl px-4 pb-28 pt-8 md:pb-12">
      <h1 className="mb-2 text-4xl font-bold">The Meadow Shop</h1>
      <p className="mb-8 text-lg text-ink-700">
        Treats and toys for your little friend. Earn coins in{" "}
        <span className="font-bold">Meadow Dash</span>!
      </p>

      {isLoading && (
        <div className="py-16 text-center" aria-busy>
          <div className="animate-bob mx-auto mb-3 text-5xl">🛍️</div>
          <p className="font-display text-lg text-ink-500">Stocking the shelves...</p>
        </div>
      )}

      {isError && (
        <div className="py-16 text-center">
          <p className="mb-4 text-ink-700">The shop door is stuck. Give it a push?</p>
          <Button onClick={() => refetch()}>Try again</Button>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items?.map((item) => {
          const canAfford = (me?.profile.coins ?? 0) >= item.price;
          return (
            <Card key={item.id}>
              <CardContent className="flex h-full flex-col pt-5">
                <div className="mb-2 text-4xl" aria-hidden>
                  {item.emoji}
                </div>
                <h2 className="font-display text-lg font-bold">{item.name}</h2>
                <p className="mb-2 flex-1 text-sm text-ink-700">{item.description}</p>
                <p className="mb-3 text-xs font-bold text-ink-500">
                  {item.hunger_effect > 0 && <span>+{item.hunger_effect} hunger </span>}
                  {item.happiness_effect > 0 && <span>+{item.happiness_effect} happiness</span>}
                </p>
                <Button
                  disabled={purchase.isPending || !canAfford}
                  onClick={() => purchase.mutate({ itemId: item.id, quantity: 1 })}
                >
                  {canAfford ? `Buy · 🪙 ${item.price}` : `Need 🪙 ${item.price}`}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </main>
  );
}
