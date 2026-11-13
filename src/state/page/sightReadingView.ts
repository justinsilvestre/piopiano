import * as Level from "#state/sightReading/level.ts";
import type { Choice } from "#state/ui/levelPicker.ts";

export function levelChoice(level: number): Choice {
  return {
    level,
    name: Level.name(level),
    description: Level.description(level),
  };
}
