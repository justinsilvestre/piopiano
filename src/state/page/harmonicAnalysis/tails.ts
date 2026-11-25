/**
 * A chord offered behind the preferred chord from an earlier beat is that chord heard from a stronger beat (see `chordsBehind.ts`),
 * so it is drawn as a lead-in to that chord's bar rather than as a chord of its own: over the stretch before the chord's bar begins,
 * named as that chord over the bass where the lead-in begins, and fading out towards the chord's bar.
 */
import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";
import type { Rank } from "#state/harmonicAnalysis/beliefRank.ts";
import { beatOfMeasureLabel } from "#state/harmonicAnalysis/position.ts";
import { labelShown, likelihoodWord } from "#state/harmonicAnalysis/wording.ts";
import { labelFormsOf } from "#state/page/harmonicAnalysis/labelForms.ts";
import type { Placed } from "#state/page/harmonicAnalysis/lanePlacement.ts";

export type Tail = Readonly<{
  /** The name of the chord it may begin, over the bass where it begins, from the widest form down. */
  labelForms: readonly string[];
  /** What it says when pointed at: which chord may begin there, where, and how likely that is. */
  sentence: string;
}>;

/** Finds the lead-in a placed bar is drawn as, given how its reading ranks, or nothing for a bar of its own. */
export function tailFinder(
  analysis: Analysis,
  placed: readonly Placed[],
  rankOf: (bar: Placed) => Rank,
): (bar: Placed) => Tail | undefined {
  const byId = new Map(placed.map((bar) => [bar.belief.hypothesis.id, bar]));
  return (bar) => {
    const owner = byId.get(bar.tailOf ?? "");
    if (owner === undefined) return undefined;
    const { hypothesis, standing } = bar.belief;
    const word = likelihoodWord(standing, rankOf(bar));
    return {
      labelForms: labelFormsOf(hypothesis),
      sentence: `${labelShown(hypothesis)} may already begin here, on ${beatOfMeasureLabel(analysis, bar.start)}. ${word}.`,
    };
  };
}
