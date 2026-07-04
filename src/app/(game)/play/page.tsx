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
import { TURMAC_ROLL_KEY } from "@/lib/game/minigames/turmac-roll";
import type { MinigameEvent } from "@/lib/game/minigames/types";

const SPECIES_EMOJI: Record<string, string> = {
  bluebird: "🐦",
  lion: "🦁",
  dragon: "🐲",
  dog: "🐶",
  cat: "🐱",
};

interface GameHandle {
  destroy: () => void;
}

interface GameDef {
  key: string;
  name: string;
  emoji: string;
  tagline: string;
  instructions: string;
  playHint: string;
  maxReward: number;
  load: () => Promise<
    (
      parent: HTMLElement,
      petEmoji: string,
      callbacks: { onGameOver: (events: MinigameEvent[]) => void },
      species?: string
    ) => GameHandle
  >;
}

const GAMES: GameDef[] = [
  {
    key: MEADOW_DASH_KEY,
    name: "Meadow Dash",
    emoji: "🏃",
    tagline: "Jump over obstacles — every one you clear earns coins.",
    instructions: "Tap the game or press",
    playHint: "Run ends when you hit an obstacle. Good luck!",
    maxReward: 40,
    load: () => import("@/minigame/meadow-dash").then((m) => m.createMeadowDash),
  },
  {
    key: TURMAC_ROLL_KEY,
    name: "Turmac Roll",
    emoji: "🏔️",
    tagline: "Switch lanes to grab snowflakes and dodge trees on the way down.",
    instructions: "Tap the top/bottom half or press",
    playHint: "Three hits and it's a wipeout — good luck!",
    maxReward: 35,
    load: () => import("@/minigame/turmac-roll").then((m) => m.createTurmacRoll),
  },
];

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
  const [gameKey, setGameKey] = useState(GAMES[0].key);
  const [phase, setPhase] = useState<Phase>({ name: "idle" });
  const containerRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<GameHandle | null>(null);
  const runIdRef = useRef<string | null>(null);

  const game = GAMES.find((g) => g.key === gameKey)!;

  const teardown = useCallback(() => {
    gameRef.current?.destroy();
    gameRef.current = null;
  }, []);

  useEffect(() => teardown, [teardown]);

  const switchGame = useCallback(
    (key: string) => {
      teardown();
      setGameKey(key);
      setPhase({ name: "idle" });
    },
    [teardown]
  );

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
      const { runId } = await api.minigameStart(game.key);
      runIdRef.current = runId;
      // Phaser is heavy — load only the chosen game's scene when a run starts.
      const create = await game.load();
      if (!containerRef.current) return;
      containerRef.current.innerHTML = "";
      gameRef.current = create(
        containerRef.current,
        SPECIES_EMOJI[data?.pet?.species ?? ""] ?? "🐾",
        { onGameOver: (events) => void submitRun(events) },
        data?.pet?.species
      );
      setPhase({ name: "playing", runId });
    } catch (error) {
      setPhase({ name: "idle" });
      toast.error(
        error instanceof ApiClientError ? error.message : "Could not start the game."
      );
    }
  }, [game, data?.pet?.species, submitRun]);

  const playing = phase.name === "playing" || phase.name === "starting" || phase.name === "submitting";

  return (
    <main className="mx-auto max-w-4xl px-4 pb-28 pt-8 md:pb-12">
      <h1 className="mb-2 text-4xl font-bold">Minigames 🎮</h1>
      <p className="mb-4 text-lg text-ink-700">
        Coins are checked and granted by the server — the client never decides your reward.
      </p>

      <div role="tablist" aria-label="Choose a minigame" className="mb-6 flex flex-wrap gap-2">
        {GAMES.map((g) => (
          <button
            key={g.key}
            role="tab"
            aria-selected={g.key === gameKey}
            disabled={playing}
            onClick={() => switchGame(g.key)}
            className={`cursor-pointer rounded-full border-2 px-4 py-2 font-display font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
              g.key === gameKey
                ? "border-peach-400 bg-peach-100 text-peach-600"
                : "border-cream-200 bg-white/70 text-ink-700 hover:border-peach-300"
            }`}
          >
            <span aria-hidden>{g.emoji}</span> {g.name}
          </button>
        ))}
      </div>

      <h2 className="mb-1 text-2xl font-bold">
        {game.emoji} {game.name}
      </h2>
      <p className="mb-6 text-ink-700">
        {game.tagline} {game.instructions}{" "}
        <kbd className="rounded bg-cream-200 px-1.5">
          {game.key === TURMAC_ROLL_KEY ? "↑ / ↓" : "space"}
        </kbd>
        .
      </p>

      <Card>
        <CardContent className="pt-5">
          <div
            ref={containerRef}
            className="relative mx-auto aspect-[40/21] w-full max-w-[800px] overflow-hidden rounded-2xl bg-sky-100"
            aria-label={`${game.name} game area`}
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
                  {phase.name === "idle" ? "Start!" : "Play again"}
                </Button>
              </>
            )}
            {phase.name === "starting" && <p className="font-display text-ink-500">Warming up...</p>}
            {phase.name === "submitting" && (
              <p className="font-display text-ink-500">Counting your coins...</p>
            )}
            {phase.name === "playing" && <p className="text-sm text-ink-500">{game.playHint}</p>}
          </div>
        </CardContent>
      </Card>

      <p className="mt-4 text-center text-xs text-ink-300">
        Rewards are checked and granted by the server — up to 🪙 {game.maxReward} per run.
      </p>
    </main>
  );
}
