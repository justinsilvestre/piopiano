/**
 * The trouble spot of a run: the short stretch of measures where most of its mistakes gathered,
 * which the app offers to practice on its own.
 */
import { sortBy } from "#core/compare.ts";
import { sum } from "#core/list.ts";
import * as Mistakes from "#state/progress/mistakes.ts";
import type { Hands } from "#state/score/hand.ts";
import type { Step } from "#state/score/step.ts";

/** A stretch of measures, as the inclusive range of their printed numbers. */
export type MeasureRange = Readonly<{ first: number; last: number }>;

/** How many mistakes make a measure troubled. */
const troubledMistakes = 2;

/** The most measures a trouble spot covers. */
const longestSpot = 4;

/**
 * The trouble spot of a run with the given hands over the given steps, or `undefined` when there is none to offer.
 * It is the troubled measure with the most mistakes, the earliest of those with as many,
 * joined with the troubled measures beside it in printed numbering, growing first towards the one with more mistakes.
 * It is offered only when it holds at least half the run's mistakes,
 * and covers, with the measure before it, at most half the distinct measures the run played.
 */
export function troubleSpot(
  hands: Hands,
  steps: readonly Step[],
  mistakes: readonly Mistakes.StepMistakes[],
): MeasureRange | undefined {
  const counts = Mistakes.measureMistakeCounts(hands, steps, mistakes);
  const troubled = new Map(
    [...counts].filter(([, count]) => count >= troubledMistakes),
  );
  const worst = sortBy(
    ([measureNumber, count]) => [-count, measureNumber],
    [...troubled],
  )[0];
  if (worst === undefined) return undefined;
  const spot = grown(troubled, { first: worst[0], last: worst[0] });
  const playedCount = new Set(steps.map((step) => step.measureNumber)).size;
  return spot.last - spot.first + 2 <= playedCount / 2 &&
    2 * countWithin(spot, counts) >= countWithin(everyMeasure, counts)
    ? spot
    : undefined;
}

const everyMeasure = { first: -1 / 0, last: 1 / 0 } satisfies MeasureRange;

/** The number of mistakes in the given measures. */
function countWithin(
  measures: MeasureRange,
  counts: ReadonlyMap<number, number>,
): number {
  return sum(
    [...counts]
      .filter(([number]) => number >= measures.first && number <= measures.last)
      .map(([, count]) => count),
  );
}

/** Joins troubled measures to either end of a spot, one at a time, until none is beside it or it is as long as a spot may be. */
function grown(
  troubled: ReadonlyMap<number, number>,
  spot: MeasureRange,
): MeasureRange {
  if (spot.last - spot.first + 1 >= longestSpot) return spot;
  const before = troubled.get(spot.first - 1);
  const after = troubled.get(spot.last + 1);
  if (before === undefined && after === undefined) return spot;
  return after === undefined || (before !== undefined && before >= after)
    ? grown(troubled, { ...spot, first: spot.first - 1 })
    : grown(troubled, { ...spot, last: spot.last + 1 });
}
