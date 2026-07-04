"use client";

import { PetSprite } from "@/components/pet-sprite";
import { Pet3DViewer } from "@/components/pet3d-viewer";
import { hasPet3D } from "@/lib/pet3d/registry";
import type { PetState } from "@/lib/game/species";

/**
 * Picks the 3D viewer when a species has a 3D model registered, otherwise
 * falls back to the flat sprite — lets 3D roll out species by species
 * without any call site needing to know which pets are "done" yet.
 */
export function PetVisual({
  species,
  state,
  alt,
  className = "",
}: {
  species: string;
  state?: PetState;
  alt: string;
  className?: string;
}) {
  if (hasPet3D(species)) {
    return <Pet3DViewer species={species} className={className} />;
  }
  return <PetSprite species={species} state={state} alt={alt} className={className} />;
}
