/**
 * Runs through a scale's or arpeggio's score, recorded as having played the item through from its score.
 */

import type { Attempt as ProgressAttempt } from "#state/progress/attempt.ts";
import type { Attempt } from "#state/scales/attempt.ts";
import type { Item as ItemType } from "#state/scales/item.ts";
import * as Item from "#state/scales/item.ts";
import * as Speed from "#state/scales/speed.ts";
import type { Hands } from "#state/score/hand.ts";

/**
 * The attempt that records a run through the whole score of the item at the given level, played with the item's own hands.
 * The score of a one-hand item holds only that hand, so a run with both hands plays it with the item's own hand too.
 * It is `undefined` for a run of a part of the score or with other hands.
 * Learn runs have no timing, and flow is not measured from the score, so it is recorded as 1.
 */
export function toAttempt(
  level: number,
  item: ItemType,
  run: ProgressAttempt,
): Attempt | undefined {
  if (
    run.sectionId === Item.id(item) &&
    (run.hands === handsOf(item) || run.hands === "Both")
  )
    return {
      id: run.id,
      itemId: Item.id(item),
      kind: "FromScore",
      level,
      notes: run.accuracy,
      timing: run.timing,
      flow: 1,
      tempoBpm: Math.round(
        (Speed.beatsPerMinute(level, item) * run.tempoPercent) / 100,
      ),
      startedAt: run.startedAt,
      durationMs: run.durationMs,
    };
  return undefined;
}

function handsOf(item: ItemType): Hands {
  if (item.hands.kind === "OneHand")
    return item.hands.value === "RightHand" ? "RightOnly" : "LeftOnly";
  return "Both";
}
