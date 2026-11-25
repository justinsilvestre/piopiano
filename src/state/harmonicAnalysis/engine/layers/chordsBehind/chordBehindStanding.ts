/**
 * How a chord offered behind another stands after the latest event: its standing follows its leader's (see `chordsBehind.ts`), and its span is set on it (see `copySpan.ts`),
 * unless its rule has it stand on its own and its leader no longer stands.
 */

import { dependenceConditions } from "#state/harmonicAnalysis/engine/dependence.ts";
import type {
  ChordHypothesis,
  Reason,
  Status,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { withCopySpan } from "#state/harmonicAnalysis/engine/layers/chordsBehind/copySpan.ts";
import type { Heard } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { HALVING_SHORTFALLS } from "#state/harmonicAnalysis/engine/ranking/likelihood.ts";
import { TOLERANCE } from "#state/harmonicAnalysis/engine/ranking/ranking.ts";

/**
 * What a chord offered behind another stands on: its leader, if still known, its span as `withCopySpan` takes it,
 * and how far its leader falls behind the best path before the halving it is offered at.
 */
export type BehindStanding = Parameters<typeof withCopySpan>[2] &
  Readonly<{
    leader: ChordHypothesis | undefined;
    shortfall: number | undefined;
    /** Whether the same chord from the same start is now a live chord of its own that lasts as long. */
    hasOwnReading: boolean;
    margin: number;
  }>;

export const behindFindings = {
  ended: "It no longer holds beside the chord it is offered behind.",
  outranked:
    "The chord it is offered behind falls too far behind the likeliest chords for it to be offered too.",
  named: "Another reading of these notes names the same harmony.",
} as const;

/** What a chord offered behind another stands on where it stands on its own: its span, as `withCopySpan` takes it, and whether a reading of its own covers it. */
export type OwnStanding = Parameters<typeof withCopySpan>[2] &
  Readonly<{
    /** Whether the same chord from the same start is now a live chord of its own that lasts as long. */
    hasOwnReading: boolean;
  }>;

/**
 * The chord offered behind a leader that no longer stands, where its rule has it stand on its own, brought up to date with the notes heard: it holds over its own span.
 * A chord the notes alone imply, as a lone line implies its harmony, is chosen from the harmonies heard around it,
 * not from the chord preferred over the same notes (Temperley, *Cognition*, pp. 159–160), and other readings of a lone line are possible (Kostka, Payne & Almén, p. 213),
 * so it keeps its standing when the chord it was offered behind is set aside.
 */
export function withOwnStanding(
  heard: Heard,
  companion: ChordHypothesis,
  { hasOwnReading, ...span }: OwnStanding,
): ChordHypothesis {
  if (hasOwnReading || (span.end !== undefined && span.end <= companion.start))
    return withStatus(companion, "Closed", behindFindings.named);
  return withStatus(
    withCopySpan(heard, companion, span),
    span.end === undefined ? "Open" : "Ended",
  );
}

/** The chord offered behind its leader, brought up to date with the leader and the notes heard. */
export function withBehindStanding(
  heard: Heard,
  companion: ChordHypothesis,
  standing: BehindStanding,
): ChordHypothesis {
  const { leader, end, basses } = standing;
  if (
    leader === undefined ||
    leader.status === "Closed" ||
    standing.hasOwnReading ||
    (end !== undefined && end <= companion.start)
  )
    return withStatus(companion, "Closed", behindFindings.ended);
  const followed = withCopySpan(heard, companion, { end, basses });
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
