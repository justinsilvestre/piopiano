/**
 * How a chord offered behind others stands after the latest event. Each of its reasons gives a standing: one behind a leader follows the leader's (see `chordsBehind.ts`),
 * and one whose rule has it stand on its own holds over its own span once its leader no longer stands.
 * The chord stands as its best reason does, and holds up to the latest end of the reasons that stand that well:
 * it stays offered while some rule still offers it.
 */

import { dependenceConditions } from "#state/harmonicAnalysis/engine/dependence.ts";
import type {
  ChordHypothesis,
  Reason,
  Status,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { HALVING_SHORTFALLS } from "#state/harmonicAnalysis/engine/ranking/likelihood.ts";
import { TOLERANCE } from "#state/harmonicAnalysis/engine/ranking/ranking.ts";

/** How one reason has the chord stand: its status, the finding behind it, if any, and where the chord stops holding for this reason. */
export type ReasonStanding = Readonly<{
  status: Status;
  finding?: string;
  end: number | undefined;
}>;

/** What a reason behind a leader stands on: the leader, if still known, and how far it falls behind the best path before the halving the chord is offered at. */
export type BehindStanding = Readonly<{
  leader: ChordHypothesis | undefined;
  end: number | undefined;
  shortfall: number | undefined;
  /** Whether the same chord from the same start is now a live chord of its own that lasts as long. */
  hasOwnReading: boolean;
  margin: number;
}>;

/** What a reason that stands on its own stands on: the chord's own end, and whether a reading of its own covers it. */
export type OwnStanding = Readonly<{
  end: number | undefined;
  hasOwnReading: boolean;
}>;

export const behindFindings = {
  ended: "It no longer holds beside the chord it is offered behind.",
  outranked:
    "The chord it is offered behind falls too far behind the likeliest chords for it to be offered too.",
  named: "Another reading of these notes names the same harmony.",
} as const;

/**
 * How a reason has the chord stand where its rule has it stand on its own and its leader no longer stands: it holds over its own span.
 * A chord the notes alone imply, as a lone line implies its harmony, is chosen from the harmonies heard around it,
 * not from the chord preferred over the same notes (Temperley, *Cognition*, pp. 159–160), and other readings of a lone line are possible (Kostka, Payne & Almén, p. 213),
 * so it keeps its standing when the chord it was offered behind is set aside.
 */
export function ownStandingOf(
  start: number,
  { end, hasOwnReading }: OwnStanding,
): ReasonStanding {
  if (hasOwnReading || (end !== undefined && end <= start))
    return { status: "Closed", finding: behindFindings.named, end };
  return { status: end === undefined ? "Open" : "Ended", end };
}

/** How a reason behind a leader has the chord stand, following the leader. */
export function behindStandingOf(
  start: number,
  standing: BehindStanding,
): ReasonStanding {
  const { leader, end, shortfall, margin } = standing;
  if (
    leader === undefined ||
    leader.status === "Closed" ||
    standing.hasOwnReading ||
    (end !== undefined && end <= start)
  )
    return { status: "Closed", finding: behindFindings.ended, end };
  if (leader.status === "Unlikely")
    return {
      status: "Unlikely",
      finding: dependenceConditions.Unlikely,
      end,
    };
  if (shortfall !== undefined && shortfall + BEHIND > margin + TOLERANCE)
    return { status: "Unlikely", finding: behindFindings.outranked, end };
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

/** How far a chord offered behind its leader ranks behind it: one halving of likelihood (see `chordsBehind.ts`). */
const BEHIND = HALVING_SHORTFALLS.Chord;
