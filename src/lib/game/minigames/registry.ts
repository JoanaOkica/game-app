import type { MinigameValidator } from "./types";
import { meadowDashValidator } from "./meadow-dash";
import { turmacRollValidator } from "./turmac-roll";

const validators = new Map<string, MinigameValidator>([
  [meadowDashValidator.key, meadowDashValidator],
  [turmacRollValidator.key, turmacRollValidator],
]);

export function getValidator(gameKey: string): MinigameValidator | undefined {
  return validators.get(gameKey);
}

export const MINIGAME_KEYS = [...validators.keys()];
