/**
 * The likeliest other way of dividing the music into phrases, or into groups of phrases, than the one the way of hearing followed takes:
 * its phrases or groups end somewhere else, and they are drawn on the third line of their row (see `harmonicAnalysisLines.ts`).
 */
import type { Analysis, Layer } from "#state/harmonicAnalysis/analysis.ts";
import { compareByLikelihood } from "#state/harmonicAnalysis/belief.ts";
import { rankFinder } from "#state/harmonicAnalysis/beliefRank.ts";
import type { Shown } from "#state/page/harmonicAnalysisBarsShown.ts";
import { endOf } from "#state/page/harmonicAnalysisClosedGroups.ts";
import {
  isForm,
  isWholePhrase,
} from "#state/page/harmonicAnalysisPhraseForms.ts";

/**
 * The bars with the other division of each of the phrases and groups rows on the third line: the likeliest phrase or group that ends where none of the first line does,
 * then each of the others, from the likeliest down, that overlaps none taken before. Only those at least less likely than their rivals are taken.
 */
export function withOtherDivisions(
  analysis: Analysis,
  eventIndex: number,
  shown: readonly Shown[],
): readonly Shown[] {
  const rankOf = rankFinder(analysis, eventIndex);
  const endKnown = (bar: Shown) => endOf(analysis, eventIndex, bar.belief);
  const taken = new Set<Shown>();
  for (const layer of LAYERS_OF_DIVISIONS) {
    const firstLineEnds = shown
      .filter((bar) => bar.line === 1 && bar.belief.hypothesis.layer === layer)
      .map(endKnown);
    const endsElsewhere = (bar: Shown) => {
      const end = endKnown(bar);
      return !firstLineEnds.some((each) =>
        each === undefined || end === undefined
          ? each === end
          : Math.abs(each - end) < TOLERANCE,
      );
    };
    const candidates = shown
      .filter(
        (bar) =>
          bar.line === undefined &&
          bar.beneath === undefined &&
          isOfDivision(bar, layer) &&
          bar.belief.standing === "Live" &&
          ["MostLikely", "Close", "Behind"].includes(rankOf(bar.belief)) &&
          endsElsewhere(bar),
      )
      .sort(
        (one, other) =>
          compareByLikelihood(one.belief, other.belief) ||
          one.belief.span.start - other.belief.span.start,
      );
    const onLine: Shown[] = [];
    for (const bar of candidates)
      if (!onLine.some((other) => overlaps(other, bar))) onLine.push(bar);
    for (const bar of onLine) taken.add(bar);
  }
  return shown.map((bar) => (taken.has(bar) ? { ...bar, line: 3 } : bar));
}

const LAYERS_OF_DIVISIONS: readonly Layer[] = ["Group", "Phrase"];

const TOLERANCE = 1e-9;

/** Whether a bar may lie on a line of phrases or groups, rather than being a form drawn beneath them or a part within a phrase. */
function isOfDivision(bar: Shown, layer: Layer): boolean {
  const { hypothesis } = bar.belief;
  return (
    hypothesis.layer === layer &&
    (layer === "Group" || (isWholePhrase(hypothesis) && !isForm(hypothesis)))
  );
}

function overlaps(one: Shown, other: Shown): boolean {
  const end = (bar: Shown) => bar.belief.span.end ?? Number.POSITIVE_INFINITY;
  return (
    one.belief.span.start < end(other) && other.belief.span.start < end(one)
  );
}
