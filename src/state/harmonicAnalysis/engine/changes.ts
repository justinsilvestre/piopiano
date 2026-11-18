/**
 * What an event changed in the hypotheses themselves: each one opened, fitting its pattern better or worse, bounded, closed,
 * made unlikely, or recovered, with the conditions that did it. Changes of likelihood are found in `likelihoodChanges.ts`,
 * and answers to what the hypotheses lead a listener to expect in `expectations.ts`.
 */

import {
  type Hypothesis,
  isLive,
  type Reason,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { dependentsOf } from "#state/harmonicAnalysis/engine/revision.ts";

/**
 * `Bounded` gives an end to a span that had none, and `Resegmented` moves an end already given.
 * `Recontextualized` opens a numeral for a chord heard before the event that already had one in another key.
 * `Outranked` makes a hypothesis unlikely, and `Recovered` makes an unlikely one likely again.
 * `FitRaised` and `FitLowered` say that the notes meet more or fewer of the conditions of the hypothesis's pattern.
 * `Strengthened` and `Weakened` say that a live hypothesis became likelier or less likely next to its rivals.
 */
export type HypothesisChangeKind =
  | "Opened"
  | "Recovered"
  | "Recontextualized"
  | "Strengthened"
  | "Weakened"
  | "FitRaised"
  | "FitLowered"
  | "Bounded"
  | "Resegmented"
  | "Closed"
  | "Outranked";

/** `Resolved` says that the music met something a hypothesis led a listener to expect, and `WentAnotherWay` that it went against it. */
export type ExpectationChangeKind = "Resolved" | "WentAnotherWay";

export type ChangeKind = HypothesisChangeKind | ExpectationChangeKind;

export type HypothesisChange = Readonly<{
  hypothesisId: string;
  kind: HypothesisChangeKind;
  reasons: readonly Reason[];
}>;

/** An answer to an expectation, told of the hypothesis that raised it. */
export type ExpectationChange = Readonly<{
  hypothesisId: string;
  kind: ExpectationChangeKind;
  reasons: readonly Reason[];
  expectationId: string;
}>;

export type Change = HypothesisChange | ExpectationChange;

export function isHypothesisChange(change: Change): change is HypothesisChange {
  return change.kind !== "Resolved" && change.kind !== "WentAnotherWay";
}

export function changesBetween(
  before: ReadonlyMap<string, Hypothesis>,
  after: ReadonlyMap<string, Hypothesis>,
  eventIndex: number,
): readonly HypothesisChange[] {
  return [...after.values()].flatMap((hypothesis) => {
    const earlier = before.get(hypothesis.id);
    if (earlier === hypothesis) return [];
    return kindsOf(before, earlier, hypothesis, eventIndex).map((kind) => ({
      hypothesisId: hypothesis.id,
      kind,
      reasons: hypothesis.reasons,
    }));
  });
}

function kindsOf(
  before: ReadonlyMap<string, Hypothesis>,
  earlier: Hypothesis | undefined,
  later: Hypothesis,
  eventIndex: number,
): readonly HypothesisChangeKind[] {
  if (earlier === undefined)
    return [
      isRecontextualized(before, later, eventIndex)
        ? "Recontextualized"
        : "Opened",
    ];
  const kinds: HypothesisChangeKind[] = [];
  if (later.fit > earlier.fit) kinds.push("FitRaised");
  if (later.fit < earlier.fit) kinds.push("FitLowered");
  const isClosing = later.status === "Closed" && earlier.status !== "Closed";
  // An embellishment's span usually ends where the next note settles its fit, which says it already.
  // It may also end with its fit unchanged, as when its reach passes with no answer or a pedal point stops.
  const isSpanNews =
    !isClosing && (later.kind !== "Embellishment" || later.fit === earlier.fit);
  if (isSpanNews && later.end !== earlier.end)
    kinds.push(earlier.end === undefined ? "Bounded" : "Resegmented");
  if (isClosing) kinds.push("Closed");
  if (later.status === "Unlikely" && earlier.status !== "Unlikely")
    return ["Outranked"];
  if (earlier.status === "Unlikely" && isLive(later)) return ["Recovered"];
  return kinds;
}

function isRecontextualized(
  before: ReadonlyMap<string, Hypothesis>,
  hypothesis: Hypothesis,
  eventIndex: number,
): boolean {
  if (hypothesis.kind !== "Numeral") return false;
  const chordId = hypothesis.chordId;
  const chord = before.get(chordId);
  return (
    chord !== undefined &&
    chord.start < eventIndex &&
    dependentsOf(before, chordId).some((id) => {
      const each = before.get(id);
      return each?.kind === "Numeral" && each.chordId === chordId;
    })
  );
}
