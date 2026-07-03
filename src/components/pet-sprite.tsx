"use client";

import { useEffect, useRef, useState } from "react";
import { spritePath, SPRITE_FALLBACK, type PetState } from "@/lib/game/species";

/**
 * Renders a pet sprite with a graceful fallback chain:
 * `{species}_{state}.png` → `{species}_idle.svg` (placeholder art) →
 * generic placeholder. Keeps the app working before final art lands.
 */
export function PetSprite({
  species,
  state = "idle",
  alt,
  className = "",
  bob = true,
}: {
  species: string;
  state?: PetState;
  alt: string;
  className?: string;
  bob?: boolean;
}) {
  const candidates = [
    spritePath(species, state),
    `/assets/species/${species}_idle.svg`,
    SPRITE_FALLBACK,
  ];
  const [index, setIndex] = useState(0);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => setIndex(0), [species, state]);

  // An image that 404s before hydration never fires onError for React, so
  // also check the loaded result on mount and advance the fallback chain.
  useEffect(() => {
    const img = imgRef.current;
    if (img?.complete && img.naturalWidth === 0) {
      setIndex((i) => Math.min(i + 1, candidates.length - 1));
    }
  }, [index, candidates.length]);

  return (
    // eslint-disable-next-line @next/next/no-img-element -- local sprite assets with runtime fallback chain
    <img
      ref={imgRef}
      src={candidates[index]}
      alt={alt}
      className={`${bob ? "animate-bob" : ""} select-none ${className}`}
      draggable={false}
      onError={() => setIndex((i) => Math.min(i + 1, candidates.length - 1))}
    />
  );
}
