/**
 * The form the phrases of a line make together, such as a period, drawn as a bracket on the line right under them (see `harmonicAnalysisLines.ts`).
 * A period is two phrases heard as a question and its answer (Kostka, Payne & Almén, p. 154), so it is drawn under the phrases it is made of.
 */

import { compare } from "#core/compare.ts";
import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";
import {
  type Belief,
  beliefIn,
  compareByLikelihood,
} from "#state/harmonicAnalysis/belief.ts";
import { rankFinder } from "#state/harmonicAnalysis/beliefRank.ts";
import type { Shown } from "#state/page/harmonicAnalysisBarsShown.ts";
import { followedFinder } from "#state/page/harmonicAnalysisBeginnings.ts";
import {
  formOrderOf,
  isForm,
  phraseIdsOf,
} from "#state/page/harmonicAnalysisPhraseForms.ts";

/**
 * The bars with the likeliest forms made only of phrases on the given line put on the line after it, as brackets taking in those phrases' bars.
 * Forms that overlap one taken come off the line; a form far less likely than its rivals is not drawn there.
 * Of forms equally likely, one the way of hearing followed takes comes first, then a period of any kind before a phrase group (Kostka, Payne & Almén, pp. 158, 160),
 * then one of fewer phrases (p. 154), then the earlier (see `formOrderOf`).
 */
export function withFormsUnder(
  analysis: Analysis,
  eventIndex: number,
  shown: readonly Shown[],
  line: 1 | 3,
): readonly Shown[] {
  const onLine = shown.filter(
    (bar) => bar.line === line && bar.belief.hypothesis.layer === "Phrase",
  );
  const barsTakenIn = takenInFinder(analysis, eventIndex, onLine);
  const rankOf = rankFinder(analysis, eventIndex);
  const isFollowed = followedFinder(analysis, eventIndex);
  const orderOf = (bar: Shown) => [
    Number(!isFollowed(bar.belief)),
    ...formOrderOf(analysis, eventIndex, bar.belief.hypothesis),
    bar.belief.span.start,
  ];
  const candidates = shown
    .filter(
      (bar) =>
        bar.line === undefined &&
        bar.beneath === undefined &&
        isForm(bar.belief.hypothesis) &&
        bar.belief.standing === "Live" &&
        ["MostLikely", "Close", "Behind"].includes(rankOf(bar.belief)),
    )
    .flatMap((bar) => {
      const takesIn = barsTakenIn(bar.belief);
      return takesIn === undefined ? [] : [{ bar, takesIn }];
    })
    .sort(
      (one, other) =>
        compareByLikelihood(one.bar.belief, other.bar.belief) ||
        compare(orderOf(one.bar), orderOf(other.bar)),
    );
  const placed = new Map<Shown, Shown>();
  const spans: { start: number; end: number }[] = [];
  for (const { bar, takesIn } of candidates) {
    const span = spanOf(takesIn);
    if (spans.some((other) => other.start < span.end && span.start < other.end))
      continue;
    spans.push(span);
    placed.set(bar, {
      ...bar,
      line: line === 1 ? 2 : 4,
      takesIn: takesIn.map((each) => each.belief.hypothesis.id),
    });
  }
  return shown.map((bar) => placed.get(bar) ?? bar);
}

/** Finds the bars of the line that hold every phrase a form takes in, in the order they begin, or nothing where one of its phrases has no bar there. */
function takenInFinder(
  analysis: Analysis,
  eventIndex: number,
  onLine: readonly Shown[],
): (form: Belief) => readonly Shown[] | undefined {
  const held = onLine.map((bar) => ({
    bar,
    readings: readingsHeldBy(analysis, eventIndex, bar),
  }));
  const holderOf = (phrase: Belief) =>
    held.find(({ readings }) =>
      readings.some(
        (reading) =>
          reading.hypothesis.id === phrase.hypothesis.id ||
          (reading.span.start === phrase.span.start &&
            reading.span.end === phrase.span.end),
      ),
    )?.bar;
  return (form) => {
    const phrases = phraseIdsOf(analysis, eventIndex, form.hypothesis.id).map(
      (id) => beliefIn(analysis, id, eventIndex),
    );
    const holders = phrases.map((phrase) => phrase && holderOf(phrase));
    if (holders.some((holder) => holder === undefined)) return undefined;
    const distinct = [...new Set(holders as Shown[])].sort(
      (one, other) => one.belief.span.start - other.belief.span.start,
    );
    return distinct.length < 2 ? undefined : distinct;
  };
}

function spanOf(bars: readonly Shown[]): { start: number; end: number } {
  return {
    start: Math.min(...bars.map((bar) => bar.belief.span.start)),
    end: Math.max(
      ...bars.map((bar) => bar.belief.span.end ?? Number.POSITIVE_INFINITY),
    ),
  };
}

/** The reading a bar stands for as heard, before its start was moved to fit its line, and the same reading from its other beginnings. */
export function readingsHeldBy(
  analysis: Analysis,
  eventIndex: number,
  bar: Shown,
): readonly Belief[] {
  const heard = beliefIn(analysis, bar.belief.hypothesis.id, eventIndex);
  return [heard ?? bar.belief, ...(bar.beginnings ?? [])];
}
