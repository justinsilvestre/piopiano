/**
 * A relation between chords, such as two chords a third apart, is a reading of how those chords follow one another, not a chord of its own.
 * The page draws it on the chords row as a bracket right under the chords it relates, rather than as a bar that competes with them.
 */
import {
  type Analysis,
  groundIdsAt,
  type Hypothesis,
  hypothesisOf,
} from "#state/harmonicAnalysis/analysis.ts";
import { mediantPatterns } from "#state/harmonicAnalysis/patterns/mediant.ts";
import { layerName } from "#state/harmonicAnalysis/wording.ts";
import type { Shown } from "#state/page/harmonicAnalysis/barsShown.ts";

export function isChordRelation(hypothesis: Hypothesis): boolean {
  return (
    hypothesis.layer === "Harmony" &&
    mediantPatterns.some((pattern) => pattern.id === hypothesis.pattern?.id)
  );
}

/** What kind of reading the panels name a reading as, beside its name: the name of its row, or for a relation between chords, related chords. */
export function readingKindName(hypothesis: Hypothesis): string {
  return isChordRelation(hypothesis)
    ? "Related chords"
    : layerName(hypothesis.layer);
}

/**
 * The bars shown, with each relation between chords drawn as a bracket that takes in the bars of the chords it relates.
 * A relation is drawn only between chords the way of hearing followed takes, for which `isHeard` holds, or once it is chosen:
 * a relation that takes in a chord offered behind another says how two other readings of the notes would follow one another,
 * and a row of brackets for each would bury the chords themselves.
 */
export function withChordRelationsTakingIn(
  analysis: Analysis,
  eventIndex: number,
  shown: readonly Shown[],
  isHeard: (id: string) => boolean,
  chosenId: string | undefined,
): readonly Shown[] {
  return shown.flatMap((each) => {
    const { hypothesis } = each.belief;
    if (!isChordRelation(hypothesis)) return [each];
    const takesIn = groundIdsAt(analysis, eventIndex, hypothesis.id).filter(
      (id) => hypothesisOf(analysis, id)?.layer === "Harmony",
    );
    return hypothesis.id === chosenId || takesIn.every(isHeard)
      ? [{ ...each, takesIn }]
      : [];
  });
}
