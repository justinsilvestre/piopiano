/**
 * A chord far less likely than a chord of the same name over part of the same music is that chord heard beginning or ending elsewhere,
 * as G heard anew on the second beat of a measure whose G began on the first. A second bar with its name would read as another chord, so it has none.
 */
import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";
import type { Belief } from "#state/harmonicAnalysis/belief.ts";
import { rankFinder } from "#state/harmonicAnalysis/beliefRank.ts";
import type { Shown } from "#state/page/harmonicAnalysis/barsShown.ts";

/** The bars without those of chords far less likely than a chord of the same name over part of the same music that is not, unless chosen. */
export function withoutFarChordRepeats(
  analysis: Analysis,
  eventIndex: number,
  bars: readonly Shown[],
  chosenId: string | undefined,
): readonly Shown[] {
  const rankOf = rankFinder(analysis, eventIndex);
  const isFar = ({ belief }: Shown) => rankOf(belief) === "FarBehind";
  const isChord = ({ belief }: Shown) => belief.hypothesis.layer === "Harmony";
  const isRepeatOf = (bar: Shown, other: Shown) =>
    other !== bar &&
    isChord(other) &&
    other.belief.hypothesis.label === bar.belief.hypothesis.label &&
    !isFar(other) &&
    isOverlapping(bar.belief, other.belief);
  return bars.filter(
    (bar) =>
      bar.belief.hypothesis.id === chosenId ||
      !isChord(bar) ||
      !isFar(bar) ||
      !bars.some((other) => isRepeatOf(bar, other)),
  );
}

function isOverlapping(first: Belief, second: Belief): boolean {
  const endOf = (belief: Belief) => belief.span.end ?? Number.POSITIVE_INFINITY;
  return (
    first.span.start < endOf(second) - TOLERANCE &&
    second.span.start < endOf(first) - TOLERANCE
  );
}

const TOLERANCE = 1e-9;
