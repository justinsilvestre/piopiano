/**
 * Whether a scale or arpeggio has been played through from its score, which it must be before it is offered from memory.
 */
import type { Attempt } from "#state/scales/attempt.ts";

/**
 * True once the item, named by its id, has a run from the score through to its end.
 * An item already played from memory counts as well, since runs from the score were not recorded at first.
 */
export function isPlayedFromScore(
  itemId: string,
  attempts: readonly Attempt[],
): boolean {
  return attempts.some((attempt) => attempt.itemId === itemId);
}
