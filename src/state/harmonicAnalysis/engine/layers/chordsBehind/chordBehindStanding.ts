/**
 * How a chord offered behind others stands after the latest event. Each of its reasons gives a standing: one behind a leader that stands holds over the span it has beside the leader (see `chordsBehind.ts`),
 * and once its leader no longer stands, over its own span.
 * The chord stands as its best reason does, and holds up to the latest end of the reasons that stand that well:
 * it stays offered while some rule still offers it.
 */

import type {
  ChordHypothesis,
  Reason,
  Status,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";

/** How one reason has the chord stand: its status, the finding behind it, if any, and where the chord stops holding for this reason. */
export type ReasonStanding = Readonly<{
  status: Status;
  finding?: string;
  end: number | undefined;
}>;

/** What a reason behind a leader that still stands stands on: where it stops holding, and whether the same chord from the same start is now a live chord of its own that lasts as long. */
export type BehindStanding = Readonly<{
  end: number | undefined;
  hasOwnReading: boolean;
}>;

/** What a reason that stands on its own stands on: the chord's own end, and whether a reading of its own covers it. */
export type OwnStanding = Readonly<{
  end: number | undefined;
  hasOwnReading: boolean;
}>;

export const behindFindings = {
  ended: "It no longer holds beside the chord it is offered behind.",
  named: "Another reading of these notes names the same harmony.",
  decorating:
    "The note that makes it dissonant is only a passing or neighbour tone over the chord on the same root.",
} as const;

/** How a reason has the chord stand once its dissonant member is heard only as passing or neighbour tones (see `builtOnDecorations.ts`). */
export function decoratingStanding(start: number): ReasonStanding {
  return { status: "Closed", finding: behindFindings.decorating, end: start };
}

/**
 * How a reason has the chord stand once its leader no longer stands: it holds over its own span.
 * A second reading of some notes is worth offering wherever two analyses are roughly equal in score (Temperley, *Cognition*, pp. 219–222), whichever is preferred.
 * A chord the notes alone imply, as a lone line implies its harmony, is likewise chosen from the harmonies heard around it,
 * not from the chord preferred over the same notes (pp. 159–160), and other readings of a lone line are possible (Kostka, Payne & Almén, p. 213).
 * So the chord keeps its standing when the chord it was offered behind is set aside.
 */
export function ownStandingOf(
  start: number,
  { end, hasOwnReading }: OwnStanding,
): ReasonStanding {
  if (hasOwnReading || (end !== undefined && end <= start))
    return { status: "Closed", finding: behindFindings.named, end };
  return { status: end === undefined ? "Open" : "Ended", end };
}

/** How a reason behind a leader that still stands has the chord stand: live over its span, unless a reading of its own covers it or the span is empty. */
export function behindStandingOf(
  start: number,
  { end, hasOwnReading }: BehindStanding,
): ReasonStanding {
  if (hasOwnReading) return endedStanding(start, start);
  return endedStanding(start, end);
}

/** A standing live up to the end given, or closed where the span it leaves is empty. */
export function endedStanding(
  start: number,
  end: number | undefined,
): ReasonStanding {
  if (end !== undefined && end <= start)
    return { status: "Closed", finding: behindFindings.ended, end };
  return { status: end === undefined ? "Open" : "Ended", end };
}

/**
 * Which of the reasons, by position, have the chord stand best: those that keep it live, or failing that, those that keep it unlikely rather than closed.
 * The chord takes their standing and the latest of their ends.
 */
export function bestReasonsOf(
  standings: readonly ReasonStanding[],
): readonly number[] {
  const rank = (each: ReasonStanding) => STATUS_RANK[each.status];
  const best = Math.min(...standings.map(rank));
  return standings.flatMap((each, index) =>
    rank(each) === best ? [index] : [],
  );
}

/** The latest of the ends given, where an end not yet heard is the latest. */
export function latestEnd(
  ends: readonly (number | undefined)[],
): number | undefined {
  return ends.some((each) => each === undefined)
    ? undefined
    : Math.max(...(ends as readonly number[]));
}

/** The chord with the status given, keeping the conditions its reasons offered it on, and the finding behind the status, if any. */
export function withStatus(
  companion: ChordHypothesis,
  status: Status,
  {
    offeredOn,
    finding,
  }: Readonly<{ offeredOn: readonly Reason[]; finding?: string }>,
): ChordHypothesis {
  const reasons: readonly Reason[] =
    finding === undefined
      ? offeredOn
      : [
          ...offeredOn,
          { condition: finding, isMet: false, isFinding: true, noteIds: [] },
        ];
  return { ...companion, status, reasons };
}

const STATUS_RANK: Readonly<Record<Status, number>> = {
  Open: 0,
  Ended: 0,
  Unlikely: 1,
  Closed: 2,
};
