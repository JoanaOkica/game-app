import type { DogModel } from "./dog";

/**
 * 3D pets are opt-in per species. Every model must satisfy the same
 * pose/run/roll contract (see DogModel) so callers (pet home, Meadow Dash,
 * Turmac Roll) never need to special-case a species — they just ask
 * "does this species have a 3D model?" and fall back to the flat sprite
 * when it doesn't (see PetSprite / PetVisual).
 *
 * Builders are dynamically imported (they pull in three.js) so pages that
 * never render a 3D pet don't pay for that bundle.
 */
export type Pet3DModel = DogModel;

const LOADERS: Record<string, () => Promise<Pet3DModel>> = {
  dog: () => import("./dog").then((m) => m.createDogModel()),
};

export function hasPet3D(species: string): boolean {
  return species in LOADERS;
}

export async function buildPet3D(species: string): Promise<Pet3DModel | null> {
  const load = LOADERS[species];
  return load ? load() : null;
}
