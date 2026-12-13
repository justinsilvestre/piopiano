/** A small picture of the piano keys around the notes to play, used for practice hints. */

import { modBy, range } from "#core/basics.ts";
import { maximum, minimum } from "#core/list.ts";
import * as Note from "#state/ui/note.ts";

/**
 * What a keyboard diagram shows: the keys to press, and the keys being held down right now.
 * A diagram that may not grow upward, for example because the music to its right must stay visible,
 * does not add keys above its range for held keys; it marks its upper edge instead.
 * `otherHandHeld` holds keys held down for the other hand, which are neither right nor wrong.
 * They never widen the diagram or mark its edge.
 */
export type Diagram = Readonly<{
  targets: readonly number[];
  held: readonly number[];
  otherHandHeld: readonly number[];
  growsUpward: boolean;
}>;

const keyWidth = 12;

/** Whether a key is held above the keys a diagram shows, within an octave of its targets. */
export function isHeldAbove(config: Diagram): boolean {
  const highestShown = maximum(keysShown(config)) ?? 0;
  return nearbyHeld(config).some((midi) => midi > highestShown);
}

/**
 * The keys held for the other hand that a diagram marks: those among the keys it spans without
 * any held keys, other than its targets.
 */
export function otherHandKeysShown(config: Diagram): number[] {
  const baseKeys = keysShown({ ...config, held: [] });
  return config.otherHandHeld.filter(
    (midi) => baseKeys.includes(midi) && !config.targets.includes(midi),
  );
}

/** The width of a diagram in pixels, including its border. */
export function width(config: Diagram): number {
  return (
    keysShown(config).filter((midi) => !Note.isBlack(midi)).length * keyWidth +
    2
  );
}

/**
 * How far, in pixels, a diagram reaches to the left of where it would start without any held keys.
 * Placing a diagram this much further left keeps its target keys in the same place as held keys come and go.
 */
export function growthLeft(config: Diagram): number {
  const baseStart = keysShown({ ...config, held: [] })[0] ?? 0;
  return (
    keysShown(config).filter((midi) => midi < baseStart && !Note.isBlack(midi))
      .length * keyWidth
  );
}

/**
 * The keys a diagram spans: the targets and any held key within an octave of them, widened to whole
 * groups of black keys (C to E, F to B), since the groups are what tells one key from another.
 */
export function keysShown(config: Diagram): number[] {
  const lowestTarget = minimum(config.targets) ?? 60;
  const highestTarget = maximum(config.targets) ?? 60;
  const lowest = minimum([lowestTarget, ...nearbyHeld(config)]) ?? lowestTarget;
  const highest = config.growsUpward
    ? (maximum([highestTarget, ...nearbyHeld(config)]) ?? highestTarget)
    : highestTarget;
  return range(groupStartAtOrBelow(lowest), groupEndAtOrAbove(highest));
}

/** The held keys within an octave of a diagram's targets, which the diagram takes into account. */
function nearbyHeld(config: Diagram): number[] {
  const lowestTarget = minimum(config.targets) ?? 60;
  const highestTarget = maximum(config.targets) ?? 60;
  return config.held.filter(
    (midi) => midi >= lowestTarget - 12 && midi <= highestTarget + 12,
  );
}

/** The nearest C or F at or below a key. */
function groupStartAtOrBelow(midi: number): number {
  let current = midi;
  while (![0, 5].includes(modBy(12, current))) current--;
  return current;
}

/** The nearest E or B at or above a key. */
function groupEndAtOrAbove(midi: number): number {
  let current = midi;
  while (![4, 11].includes(modBy(12, current))) current++;
  return current;
}
