/**
 * The fixed starter species list. Sprites live in /public/assets/species/
 * following the naming scheme `{id}_{state}.png` (see that folder's README).
 * `accent` drives per-species UI theming (cards, adoption screen).
 */
export const PET_STATES = ["idle", "happy", "hungry"] as const;
export type PetState = (typeof PET_STATES)[number];

export interface Species {
  id: string;
  name: string;
  tagline: string;
  accent: string; // tailwind-safe hex used for card backgrounds
  description: string;
}

export const SPECIES: readonly Species[] = [
  {
    id: "bluebird",
    name: "Bluebird",
    tagline: "A cheerful early riser",
    accent: "#a3d5ec",
    description:
      "Always the first one awake, the Bluebird greets every morning with a song and expects breakfast promptly.",
  },
  {
    id: "lion",
    name: "Lion Cub",
    tagline: "Brave... mostly",
    accent: "#f5c542",
    description:
      "A tiny king with a big mane and an even bigger appetite. Practices roaring in the mirror.",
  },
  {
    id: "dragon",
    name: "Dragonling",
    tagline: "Warm-hearted, literally",
    accent: "#d9a8e8",
    description:
      "A gentle little dragon who can't breathe fire yet — just very enthusiastic warm sighs.",
  },
  {
    id: "dog",
    name: "Spotted Pup",
    tagline: "Everyone's best friend",
    accent: "#ffc9a8",
    description:
      "A golden pup with purple spots and boundless optimism. Loyal to a fault, hungry by default.",
  },
  {
    id: "cat",
    name: "Swirl Cat",
    tagline: "Elegant and knows it",
    accent: "#e3f3d9",
    description:
      "A cream-and-caramel cat with swirl markings. Affectionate on her own schedule, which is often.",
  },
] as const;

export const SPECIES_IDS = SPECIES.map((s) => s.id);

export function getSpecies(id: string): Species | undefined {
  return SPECIES.find((s) => s.id === id);
}

/** Sprite path with graceful fallback handled by the PetSprite component. */
export function spritePath(speciesId: string, state: PetState = "idle"): string {
  return `/assets/species/${speciesId}_${state}.png`;
}

export const SPRITE_FALLBACK = "/assets/species/placeholder.svg";
