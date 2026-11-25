/**
 * A chord offered behind the preferred chord from an earlier beat is that chord heard from a stronger beat (see `chordsBehind.ts`),
 * so it is drawn as a lead-in to that chord's bar rather than as a chord of its own: over the stretch before the chord's bar begins,
 * named as that chord over the bass where the lead-in begins, and fading out towards the chord's bar.
 * An augmented sixth chord is named by its own bass, the lowered sixth degree of its key (Kostka, Payne & Almén, p. 382), so its lead-in is named by the chord alone.
 */
import type { Analysis, Hypothesis } from "#state/harmonicAnalysis/analysis.ts";
import type { Rank } from "#state/harmonicAnalysis/beliefRank.ts";
import { beatOfMeasureLabel } from "#state/harmonicAnalysis/position.ts";
import { labelShown, likelihoodWord } from "#state/harmonicAnalysis/wording.ts";
import { labelFormsOf } from "#state/page/harmonicAnalysis/labelForms.ts";
import type { Placed } from "#state/page/harmonicAnalysis/lanePlacement.ts";

export type Tail = Readonly<{
  /** The name of the chord it may begin, over the bass where it begins, from the widest form down. */
  labelForms: readonly string[];
  /** What it says when pointed at: which chord may begin there, where, why, and how likely that is. */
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
    const { standing } = bar.belief;
    const hypothesis = withoutBassOfAugmentedSixth(bar.belief.hypothesis);
    const word = likelihoodWord(standing, rankOf(bar));
    return {
      labelForms: labelFormsOf(hypothesis),
      sentence: `${labelShown(hypothesis)} may already begin here, on ${beatOfMeasureLabel(analysis, bar.start)}. ${hypothesis.claim} ${word}.`,
    };
  };
}

/** The chord named without the bass it is heard over, where it is an augmented sixth chord, whose name already gives its bass. */
function withoutBassOfAugmentedSixth(hypothesis: Hypothesis): Hypothesis {
  const label = hypothesis.label.replace(AUGMENTED_SIXTH_OVER_BASS, "$1");
  return label === hypothesis.label
    ? hypothesis
    : { ...hypothesis, label, shortLabel: label };
}

/** An augmented sixth chord's symbol followed by another bass, as in "B♭It⁺⁶/D". */
const AUGMENTED_SIXTH_OVER_BASS = /^(.*(?:It|Fr|Ger)⁺⁶)\/[A-G][♯♭𝄪𝄫]*$/u;
