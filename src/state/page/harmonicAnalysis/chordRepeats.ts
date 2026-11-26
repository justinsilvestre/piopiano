/**
 * A chord far less likely than a chord of the same name over part of the same music is that chord heard beginning or ending elsewhere,
 * as G heard anew on the second beat of a measure whose G began on the first. A second bar with its name would read as another chord, so it has none.
 * Where every chord of that name over the music is far less likely, one bar is drawn for them: the one that stands best, then the likeliest, then the longest.
 * Of chords heard in the notes with one name from the same beat, which differ only in where they end, one bar is drawn in the same way, however likely the others,
 * unless the way of hearing followed takes another of them.
 */
import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";
import {
  type Belief,
  compareByLikelihood,
  heardUntil,
} from "#state/harmonicAnalysis/belief.ts";
import { rankFinder } from "#state/harmonicAnalysis/beliefRank.ts";
import type { Shown } from "#state/page/harmonicAnalysis/barsShown.ts";

/**
 * The bars without those of chords far less likely than a chord of the same name over part of the same music that is not,
 * with one of the far less likely chords of one name over the same music, and with one of the chords heard in the notes with one name from the same beat, unless chosen.
 */
export function withoutFarChordRepeats(
  analysis: Analysis,
  eventIndex: number,
  bars: readonly Shown[],
  chosenId: string | undefined,
): readonly Shown[] {
  const rankOf = rankFinder(analysis, eventIndex);
  const until = heardUntil(analysis, eventIndex);
  const isFar = ({ belief }: Shown) => rankOf(belief) === "FarBehind";
  const isChord = ({ belief }: Shown) => belief.hypothesis.layer === "Harmony";
  const isRepeatOf = (bar: Shown, other: Shown) =>
    other !== bar &&
    isChord(other) &&
    other.belief.hypothesis.label === bar.belief.hypothesis.label &&
    isOverlapping(bar.belief, other.belief) &&
    (!isFar(other) || isAhead(other, bar, bars, until));
  const isStruck = ({ belief: { hypothesis } }: Shown) =>
    hypothesis.noteIds !== undefined && hypothesis.offeredBehind === undefined;
  const isTwinOf = (bar: Shown, other: Shown) =>
    other !== bar &&
    isStruck(other) &&
    other.belief.hypothesis.label === bar.belief.hypothesis.label &&
    Math.abs(other.belief.span.start - bar.belief.span.start) < TOLERANCE &&
    isAhead(other, bar, bars, until);
  const isLessLikelyTwin = (bar: Shown) =>
    isStruck(bar) &&
    bar.isTaken !== true &&
    bars.some((other) => isTwinOf(bar, other));
  return bars.filter(
    (bar) =>
      bar.belief.hypothesis.id === chosenId ||
      !isChord(bar) ||
      (!isLessLikelyTwin(bar) &&
        (!isFar(bar) || !bars.some((other) => isRepeatOf(bar, other)))),
  );
}

/** Whether one bar stands ahead of another: live before set aside, then the likelier, then the longer, then the one listed first. */
function isAhead(
  one: Shown,
  other: Shown,
  bars: readonly Shown[],
  until: number,
): boolean {
  const order =
    standingOrder(one.belief) - standingOrder(other.belief) ||
    compareByLikelihood(one.belief, other.belief) ||
    lengthOf(other.belief, until) - lengthOf(one.belief, until);
  return order < 0 || (order === 0 && bars.indexOf(one) < bars.indexOf(other));
}

function standingOrder(belief: Belief): number {
  return belief.standing === "Live" ? 0 : 1;
}

function lengthOf(belief: Belief, until: number): number {
  return (belief.span.end ?? until) - belief.span.start;
}

function isOverlapping(first: Belief, second: Belief): boolean {
  const endOf = (belief: Belief) => belief.span.end ?? Number.POSITIVE_INFINITY;
  return (
    first.span.start < endOf(second) - TOLERANCE &&
    second.span.start < endOf(first) - TOLERANCE
  );
}

const TOLERANCE = 1e-9;
