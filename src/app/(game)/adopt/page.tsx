"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { PetSprite } from "@/components/pet-sprite";
import { SPECIES } from "@/lib/game/species";
import { useAdopt, useMe } from "@/lib/api/hooks";

export default function AdoptPage() {
  const router = useRouter();
  const { data, isLoading } = useMe();
  const [selected, setSelected] = useState<string | null>(null);
  const [name, setName] = useState("");
  const adopt = useAdopt(() => router.push("/home?welcome=1"));

  if (!isLoading && data?.pet) {
    router.replace("/home");
    return null;
  }

  return (
    <main className="mx-auto max-w-4xl px-4 pb-28 pt-8 md:pb-12">
      <h1 className="mb-2 text-center text-4xl font-bold">Choose your friend</h1>
      <p className="mb-8 text-center text-lg text-ink-700">
        Every species is a wonderful choice. Trust your heart. 💛
      </p>

      <div
        role="radiogroup"
        aria-label="Species"
        className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5"
      >
        {SPECIES.map((s) => (
          <motion.button
            key={s.id}
            role="radio"
            aria-checked={selected === s.id}
            whileTap={{ scale: 0.96 }}
            onClick={() => setSelected(s.id)}
            className={`cursor-pointer rounded-blob border-4 p-3 text-center transition-colors ${
              selected === s.id ? "border-peach-400 bg-white" : "border-transparent bg-white/60"
            }`}
            style={{ backgroundColor: selected === s.id ? undefined : `${s.accent}33` }}
          >
            <PetSprite species={s.id} alt={s.name} className="mx-auto size-24" bob={selected === s.id} />
            <div className="mt-2 font-display font-bold">{s.name}</div>
            <div className="text-xs text-ink-500">{s.tagline}</div>
          </motion.button>
        ))}
      </div>

      {selected && (
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
          <Card className="mx-auto max-w-md">
            <CardContent className="pt-5">
              <p className="mb-4 text-center text-ink-700">
                {SPECIES.find((s) => s.id === selected)?.description}
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (selected && name.trim()) {
                    adopt.mutate({ species: selected, name: name.trim() });
                  }
                }}
              >
                <Label htmlFor="pet-name">Name your pet</Label>
                <Input
                  id="pet-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  minLength={2}
                  maxLength={24}
                  required
                  placeholder="Something lovely"
                  autoFocus
                />
                <Button
                  type="submit"
                  size="lg"
                  className="mt-4 w-full"
                  disabled={adopt.isPending || name.trim().length < 2}
                >
                  {adopt.isPending ? "Adopting..." : "Adopt 🎀"}
                </Button>
              </form>
            </CardContent>
          </Card>
        </motion.div>
      )}
    </main>
  );
}
