/** How a chord offered behind another stands after the latest event: its standing follows its leader's (see `chordsBehind.ts`), and its span is set on it (see `copySpan.ts`). */

import { dependenceConditions } from "#state/harmonicAnalysis/engine/dependence.ts";
import type {
  ChordHypothesis,
  Reason,
  Status,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  type NextLeader,
  withCopySpan,
} from "#state/harmonicAnalysis/engine/layers/chordsBehind/copySpan.ts";
import type { Heard } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { HALVING_SHORTFALLS } from "#state/harmonicAnalysis/engine/ranking/likelihood.ts";
import { TOLERANCE } from "#state/harmonicAnalysis/engine/ranking/ranking.ts";

/**
 * What a chord offered behind another stands on: its leader, if still known, the chords it goes on behind once its leader ends,
 * where it stops holding, and how far it falls behind the best path before the halving it is offered at.
 */
export type BehindStanding = Readonly<{
  leader: ChordHypothesis | undefined;
  next: readonly NextLeader[];
  end: number | undefined;
  /** The notes it holds, where its rule names them rather than taking its leader's. */
  memberIds?: readonly number[];
  shortfall: number | undefined;
  /** Whether the same chord from the same start is now a live chord of its own that lasts as long. */
  hasOwnReading: boolean;
  margin: number;
}>;

export const behindFindings = {
  ended: "It no longer holds beside the chord it is offered behind.",
  outranked:
    "The chord it is offered behind falls too far behind the likeliest chords for it to be offered too.",
} as const;

/** The chord offered behind its leader, brought up to date with the leader and the notes heard. */
export function withBehindStanding(
  heard: Heard,
  companion: ChordHypothesis,
  standing: BehindStanding,
): ChordHypothesis {
  const { leader, next, end } = standing;
  if (
    leader === undefined ||
    leader.status === "Closed" ||
    standing.hasOwnReading ||
    (end !== undefined && end <= companion.start)
  )
    return withStatus(companion, "Closed", behindFindings.ended);
  const followed = withCopySpan(heard, companion, {
    leader,
    next,
    end,
    memberIds: standing.memberIds,
  });
  if (leader.status === "Unlikely")
    return withStatus(followed, "Unlikely", dependenceConditions.Unlikely);
  if (
    standing.shortfall !== undefined &&
    standing.shortfall + HALVING_SHORTFALLS.Chord > standing.margin + TOLERANCE
  )
    return withStatus(followed, "Unlikely", behindFindings.outranked);
  return withStatus(followed, end === undefined ? "Open" : "Ended");
}

/** The chord with the status given, keeping the condition its rule offered it on, and the finding behind the status, if any. */
function withStatus(
  companion: ChordHypothesis,
  status: Status,
  finding?: string,
): ChordHypothesis {
  const offeredOn = companion.reasons.slice(0, 1);
  const reasons: readonly Reason[] =
    finding === undefined
      ? offeredOn
      : [
          ...offeredOn,
          { condition: finding, isMet: false, isFinding: true, noteIds: [] },
        ];
  return { ...companion, status, reasons };
}
