/**
 * A chord offered behind the preferred chord from an earlier beat is that chord heard from a stronger beat (see `harmonicAnalysisChordsBehind.ts`),
 * so it is drawn as a tail rather than as a bar of its own: over the stretch before the chord's bar begins, joined to the start of that bar,
 * named not by the chord but by where the chord may begin.
 */
import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";
import type { Rank } from "#state/harmonicAnalysis/beliefRank.ts";
import { beatOfMeasureLabel } from "#state/harmonicAnalysis/position.ts";
import { labelShown, likelihoodWord } from "#state/harmonicAnalysis/wording.ts";
import type { Placed } from "#state/page/harmonicAnalysisLanePlacement.ts";

export type Tail = Readonly<{
  /** How many rows beneath the bar it belongs to the tail lies, for the riser that joins the two. */
  rowsBelow: number;
  /** What the tail says when pointed at: which chord may begin there, where, and how likely that is. */
  sentence: string;
  /** The time from which the tail's row holds no other bar up to the tail, so that its words may lie back over that stretch where the tail is too narrow for them. */
  roomStart: number;
}>;

/** The words on a tail where there is room for them, from the widest form down. */
export const TAIL_LABEL_FORMS: readonly string[] = ["may begin here"];

/** Finds the tail a placed bar is drawn as, given how its reading ranks, or nothing for a bar of its own. */
export function tailFinder(
  analysis: Analysis,
  placed: readonly Placed[],
  rankOf: (bar: Placed) => Rank,
): (bar: Placed) => Tail | undefined {
  const byId = new Map(placed.map((bar) => [bar.belief.hypothesis.id, bar]));
  return (bar) => {
    const owner = byId.get(bar.tailOf ?? "");
    if (owner === undefined) return undefined;
    const word = likelihoodWord(bar.belief.standing, rankOf(bar));
    return {
      rowsBelow: bar.row - owner.row,
      roomStart: Math.max(
        0,
        ...placed
          .filter((other) => other.row === bar.row && other.end <= bar.start)
          .map((other) => other.end),
      ),
      sentence: `${labelShown(owner.belief.hypothesis)} may already begin here, on ${beatOfMeasureLabel(analysis, bar.start)}. ${word}.`,
    };
  };
}
