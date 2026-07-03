"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { api, ApiClientError } from "@/lib/api/client";
import { useMe } from "@/lib/api/hooks";
import { MEADOW_DASH_KEY } from "@/lib/game/minigames/meadow-dash";
import type { MinigameEvent } from "@/lib/game/minigames/types";

const SPECIES_EMOJI: Record<string, string> = {
  bluebird: "🐦",
  lion: "🦁",
  dragon: "🐲",
  dog: "🐶",
  cat: "🐱",
};

type Phase =
  | { name: "idle" }
  | { name: "starting" }
  | { name: "playing"; runId: string }
  | { name: "submitting" }
  | { name: "done"; reward: number }
  | { name: "rejected" };

export default function PlayPage() {
  const { data } = useMe();
  const queryClient = useQueryClient();
  const [phase, setPhase] = useState<Phase>({ name: "idle" });
  const containerRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<{ destroy: () => void } | null>(null);
  const runIdRef = useRef<string | null>(null);

  const teardown = useCallback(() => {
    gameRef.current?.destroy();
    gameRef.current = null;
  }, []);

  useEffect(() => teardown, [teardown]);

  const submitRun = useCallback(
    async (events: MinigameEvent[]) => {
      const runId = runIdRef.current;
      teardown();
      if (!runId) return;
      setPhase({ name: "submitting" });
      try {
        const result = await api.minigameComplete({ runId, events });
        queryClient.invalidateQueries({ queryKey: ["me"] });
        setPhase({ name: "done", reward: result.reward });
      } catch (error) {
        setPhase({ name: "rejected" });
        toast.error(
          error instanceof ApiClientError ? error.message : "Could not submit the run."
        );
      }
    },
    [queryClient, teardown]
  );

  const startGame = useCallback(async () => {
    setPhase({ name: "starting" });
    try {
      const { runId } = await api.minigameStart(MEADOW_DASH_KEY);
      runIdRef.current = runId;
      // Phaser is heavy — load it only when a run actually starts.
      const { createMeadowDash } = await import("@/minigame/meadow-dash");
      if (!containerRef.current) return;
      containerRef.current.innerHTML = "";
      gameRef.current = createMeadowDash(
        containerRef.current,
        SPECIES_EMOJI[data?.pet?.species ?? ""] ?? "🐾",
        { onGameOver: (events) => void submitRun(events) }
      );
      setPhase({ name: "playing", runId });
    } catch (error) {
      setPhase({ name: "idle" });
      toast.error(
        error instanceof ApiClientError ? error.message : "Could not start the game."
      );
    }
  }, [data?.pet?.species, submitRun]);

  return (
    <main className="mx-auto max-w-4xl px-4 pb-28 pt-8 md:pb-12">
      <h1 className="mb-2 text-4xl font-bold">Meadow Dash 🎮</h1>
      <p className="mb-6 text-lg text-ink-700">
        Jump over obstacles — every one you clear earns coins. Tap the game or
        press <kbd className="rounded bg-cream-200 px-1.5">space</kbd> to jump.
      </p>

      <Card>
        <CardContent className="pt-5">
          <div
            ref={containerRef}
            className="mx-auto aspect-[40/21] w-full max-w-[800px] overflow-hidden rounded-2xl bg-sky-100"
            aria-label="Meadow Dash game area"
          />

          <div className="mt-5 text-center">
            {(phase.name === "idle" || phase.name === "rejected" || phase.name === "done") && (
              <>
                {phase.name === "done" && (
                  <motion.p
                    initial={{ scale: 0.6, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="mb-3 font-display text-2xl font-bold text-meadow-700"
                  >
                    {phase.reward > 0 ? `You earned 🪙 ${phase.reward}!` : "No coins this time — keep practicing!"}
                  </motion.p>
                )}
                {phase.name === "rejected" && (
                  <p className="mb-3 font-bold text-danger-500">
                    That run couldn&apos;t be verified — no coins awarded.
                  </p>
                )}
                <Button size="lg" onClick={startGame}>
                  {phase.name === "idle" ? "Start running!" : "Run again"}
                </Button>
              </>
            )}
            {phase.name === "starting" && <p className="font-display text-ink-500">Warming up...</p>}
            {phase.name === "submitting" && (
              <p className="font-display text-ink-500">Counting your coins...</p>
            )}
            {phase.name === "playing" && (
              <p className="text-sm text-ink-500">Run ends when you hit an obstacle. Good luck!</p>
            )}
          </div>
        </CardContent>
      </Card>

      <p className="mt-4 text-center text-xs text-ink-300">
        Rewards are checked and granted by the server — up to 🪙 40 per run.
      </p>
    </main>
  );
}
