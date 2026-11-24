/**
 * The lines of the groups and phrases rows, drawn by what each is for rather than by rank alone: the way of hearing followed on the first,
 * the form its phrases make on the second, and the likeliest other division of the music, into phrases or groups that end elsewhere, on the third.
 * What a listener counts as a phrase is partly a matter of the listener (Kostka, Payne & Almén, p. 151), so the third line shows that other divisions exist.
 */
import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";
import type { Line, Shown } from "#state/page/harmonicAnalysis/barsShown.ts";
import { followedFinder } from "#state/page/harmonicAnalysis/beginnings.ts";
import { withFormsUnder } from "#state/page/harmonicAnalysis/lineForms.ts";
import { withOtherDivisions } from "#state/page/harmonicAnalysis/otherDivisions.ts";
import {
  isPartOfPeriod,
  isWholePhrase,
} from "#state/page/harmonicAnalysis/phraseForms.ts";

/**
 * The bars with the line each belongs on. The groups of the way of hearing followed already lie on the first line (see `withFollowedGroupsOnOneLine`).
 * An antecedent or consequent over the same music as a phrase of the first line has no bar of its own, unless it is chosen, since the period's closer look names it.
 */
export function withLines(
  analysis: Analysis,
  eventIndex: number,
  chosenId: string | undefined,
  shown: readonly Shown[],
): readonly Shown[] {
  const followed = withFollowedPhrasesOnOneLine(analysis, eventIndex, shown);
  const firstLine = followed.filter((bar) => bar.line === 1);
  const isOverFirstLine = (bar: Shown) =>
    bar.belief.hypothesis.id !== chosenId &&
    isPartOfPeriod(bar.belief.hypothesis) &&
    firstLine.some((other) => other !== bar && isOverSameMusic(other, bar));
  const lined = withoutOverlaps(
    followed.filter((bar) => !isOverFirstLine(bar)),
  );
  const withForms = withFormsUnder(analysis, eventIndex, lined, 1);
  return withFormsUnder(
    analysis,
    eventIndex,
    withOtherDivisions(analysis, eventIndex, withForms),
    3,
  );
}

/** The bars with the whole phrases of the way of hearing followed with nothing chosen marked for the first line. */
function withFollowedPhrasesOnOneLine(
  analysis: Analysis,
  eventIndex: number,
  shown: readonly Shown[],
): readonly Shown[] {
  const isFollowed = followedFinder(analysis, eventIndex);
  return shown.map((bar) =>
    bar.belief.hypothesis.layer === "Phrase" &&
    bar.beneath === undefined &&
    isWholePhrase(bar.belief.hypothesis) &&
    isFollowed(bar.belief)
      ? { ...bar, line: 1 }
      : bar,
  );
}

/** Whether two bars stand for readings of the same row over the same music, as an antecedent and its phrase do. */
function isOverSameMusic(one: Shown, other: Shown): boolean {
  const { span, hypothesis } = one.belief;
  return (
    hypothesis.layer === other.belief.hypothesis.layer &&
    span.start === other.belief.span.start &&
    span.end === other.belief.span.end
  );
}

/**
 * The bars with each line of a row free of overlaps: where a bar of the first line begins before the one before it ends, as when a phrase begins on the chord that ends the one before,
 * it is drawn from that end; one that ends no later than that is left off the line. Bars come in the order they begin.
 */
export function withoutOverlaps(shown: readonly Shown[]): readonly Shown[] {
  const ends = new Map<string, number>();
  const keyOf = (bar: Shown, line: Line) =>
    `${bar.belief.hypothesis.layer} ${line}`;
  const fitted = new Map<Shown, Shown>();
  for (const bar of [...shown].sort(byStart)) {
    if (bar.line === undefined) continue;
    const before = ends.get(keyOf(bar, bar.line));
    const { start, end = Number.POSITIVE_INFINITY } = bar.belief.span;
    if (before !== undefined && end <= before) {
      fitted.set(bar, { ...bar, line: undefined });
      continue;
    }
    ends.set(keyOf(bar, bar.line), end);
    fitted.set(
      bar,
      before !== undefined && start < before ? startingAt(bar, before) : bar,
    );
  }
  return shown.map((bar) => fitted.get(bar) ?? bar);
}

function byStart(one: Shown, other: Shown): number {
  return one.belief.span.start - other.belief.span.start;
}

function startingAt(bar: Shown, start: number): Shown {
  const { belief } = bar;
  return { ...bar, belief: { ...belief, span: { ...belief.span, start } } };
}
