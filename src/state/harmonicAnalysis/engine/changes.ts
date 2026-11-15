/** What an event changed: each hypothesis opened, strengthened, weakened, bounded, or closed, with the conditions that did it. */
import {
  type Hypothesis,
  isLive,
  type Reason,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";

/**
 * `Bounded` gives an end to a span that had none, and `Resegmented` moves an end already given.
 * `Recontextualized` opens a numeral for a chord heard before the event that already had one in another key.
 * `Outranked` makes a hypothesis unlikely, and `Recovered` makes an unlikely one likely again.
 */
export type ChangeKind =
  | "Opened"
  | "Recovered"
  | "Recontextualized"
  | "Strengthened"
  | "Weakened"
  | "Bounded"
  | "Resegmented"
  | "Closed"
  | "Outranked";

export type Change = Readonly<{
  hypothesisId: string;
  kind: ChangeKind;
  reasons: readonly Reason[];
}>;

export function changesBetween(
  before: ReadonlyMap<string, Hypothesis>,
  after: ReadonlyMap<string, Hypothesis>,
  eventIndex: number,
): readonly Change[] {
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
): readonly ChangeKind[] {
  if (earlier === undefined)
    return [
      isRecontextualized(before, later, eventIndex)
        ? "Recontextualized"
        : "Opened",
    ];
  const kinds: ChangeKind[] = [];
  if (later.support > earlier.support) kinds.push("Strengthened");
  if (later.support < earlier.support) kinds.push("Weakened");
  const isClosing = later.status === "Closed" && earlier.status !== "Closed";
  // An embellishment's span is its note, so only its support and status say anything new.
  const isSpanNews = later.kind !== "Embellishment" && !isClosing;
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
    [...before.values()].some(
      (each) => each.kind === "Numeral" && each.chordId === chordId,
    )
  );
}
