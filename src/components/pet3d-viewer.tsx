"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";

/**
 * The 3D pet viewer for the pet-home page: idle motion, drag-to-rotate,
 * and a "Do a trick!" button that morphs the pet into a ball and back —
 * the same pose contract Meadow Dash and Turmac Roll drive during play.
 * Three.js loads client-side only (it needs a canvas/WebGL context).
 */
export function Pet3DViewer({ species, className = "" }: { species: string; className?: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [tricking, setTricking] = useState(false);

  useEffect(() => {
    let destroyed = false;
    let raf = 0;
    let cleanup: (() => void) | undefined;

    (async () => {
      const [{ createPet3DOverlay }, { buildPet3D }] = await Promise.all([
        import("@/lib/pet3d/overlay"),
        import("@/lib/pet3d/registry"),
      ]);
      if (destroyed || !containerRef.current) return;

      const model = await buildPet3D(species);
      if (destroyed || !model) return; // no 3D model for this species yet — caller falls back to 2D

      const el = containerRef.current;
      const size = Math.min(el.clientWidth, 320);
      // Zoomed out enough, and anchored low enough, that the tallest pose
      // (standing, ears up) never clips the top of the frame.
      const overlay = createPet3DOverlay(el, size, size, size / 2.3);
      overlay.add(model.group);
      overlay.setSubjectPosition(model.group, size / 2, size * 0.8);
      model.group.rotation.y = -0.5;

      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      let phase = 0;
      let morphT = 0;
      let dragging = false;
      let dragStartX = 0;
      let rotStartY = model.group.rotation.y;
      let trickTween: { start: number; duration: number } | null = null;

      const onPointerDown = (e: PointerEvent) => {
        dragging = true;
        dragStartX = e.clientX;
        rotStartY = model.group.rotation.y;
      };
      const onPointerMove = (e: PointerEvent) => {
        if (!dragging) return;
        model.group.rotation.y = rotStartY + (e.clientX - dragStartX) * 0.012;
      };
      const onPointerUp = () => {
        dragging = false;
      };
      el.addEventListener("pointerdown", onPointerDown);
      window.addEventListener("pointermove", onPointerMove);
      window.addEventListener("pointerup", onPointerUp);

      (el as HTMLDivElement & { __trick?: () => void }).__trick = () => {
        trickTween = { start: performance.now(), duration: 2200 };
      };

      const tick = (now: number) => {
        if (destroyed) return;
        phase += reduceMotion ? 0 : 0.045;

        if (trickTween) {
          const elapsed = now - trickTween.start;
          const t = Math.min(1, elapsed / trickTween.duration);
          // ease out-and-back: 0 -> 1 -> 0 across the duration
          morphT = Math.sin(t * Math.PI);
          if (t >= 1) trickTween = null;
        }

        model.setPose(morphT);
        if (morphT < 0.05) model.setRunPhase(phase, 0.22);
        if (!dragging && reduceMotion) {
          // keep a static, legible pose instead of auto-rotating
        } else if (!dragging) {
          model.group.rotation.y += 0.0025;
        }

        overlay.render();
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);

      cleanup = () => {
        el.removeEventListener("pointerdown", onPointerDown);
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("pointerup", onPointerUp);
        overlay.destroy();
      };
    })();

    return () => {
      destroyed = true;
      cancelAnimationFrame(raf);
      cleanup?.();
    };
  }, [species]);

  const doTrick = () => {
    setTricking(true);
    const el = containerRef.current as (HTMLDivElement & { __trick?: () => void }) | null;
    el?.__trick?.();
    setTimeout(() => setTricking(false), 2300);
  };

  return (
    <div className="flex flex-col items-center">
      <div
        ref={containerRef}
        className={`relative cursor-grab touch-none active:cursor-grabbing ${className}`}
        role="img"
        aria-label="3D model of your pet — drag to rotate"
      />
      <div className="mt-2 text-center">
        <Button variant="outline" size="sm" onClick={doTrick} disabled={tricking}>
          {tricking ? "Rolling up..." : "Do a trick! 🐾"}
        </Button>
        <p className="mt-1 text-xs text-ink-300">Drag to look around</p>
      </div>
    </div>
  );
}
