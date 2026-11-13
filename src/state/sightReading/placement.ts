/**
 * The rules of the placement: one exercise per level from the Initial level upwards,
 * until one goes poorly, and the user starts at the last level that went well.
 */
import * as Level from "#state/sightReading/level.ts";

/**
 * The share of an exercise's notes that must be right for the level to count as having gone well.
 */
const passMark = 0.7;

export type Next =
  | { kind: "ReadLevel"; value: number }
  | { kind: "PlacedAt"; value: number };

/**
 * What follows an exercise read at the given level, given the share of its notes that were right.
 */
export function afterExercise(level: number, notes: number): Next {
  if (notes < passMark)
    return { kind: "PlacedAt", value: Math.max(Level.first, level - 1) };
  if (level >= Level.last) return { kind: "PlacedAt", value: Level.last };
  return { kind: "ReadLevel", value: level + 1 };
}

/**
 * The level to place the user at when no exercise fits the given level.
 */
export function whenNoneFits(level: number): number {
  return Math.max(Level.first, level - 1);
}
