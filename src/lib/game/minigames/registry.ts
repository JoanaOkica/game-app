import type { MinigameValidator } from "./types";
import { meadowDashValidator } from "./meadow-dash";

const validators = new Map<string, MinigameValidator>([
  [meadowDashValidator.key, meadowDashValidator],
]);

export function getValidator(gameKey: string): MinigameValidator | undefined {
  return validators.get(gameKey);
}

export const MINIGAME_KEYS = [...validators.keys()];
