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
export const longestSpot = 4;

/** The smallest share of a run's mistakes that a trouble spot holds. */
const smallestShare = 1 / 3;

/**
 * The trouble spot of a run with the given hands over the given steps, or `undefined` when there is none.
 * It is the stretch of up to four troubled measures, side by side in printed numbering, that holds the most mistakes,
 * the earliest of those with as many.
 * There is one only when it holds at least a third of the run's mistakes.
 */
export function troubleSpot(
  hands: Hands,
  steps: readonly Step[],
  mistakes: readonly Mistakes.StepMistakes[],
): MeasureRange | undefined {
  const counts = Mistakes.measureMistakeCounts(hands, steps, mistakes);
  const troubled = [...counts]
    .filter(([, count]) => count >= troubledMistakes)
    .map(([measureNumber]) => measureNumber);
  const spot = sortBy(
    (stretch) => [-countWithin(stretch, counts), stretch.first],
    stretches(new Set(troubled)),
  )[0];
  return spot !== undefined &&
    countWithin(spot, counts) >= smallestShare * sum([...counts.values()])
    ? spot
    : undefined;
}

/** Every stretch of up to the longest spot's length of the given measures that lie side by side. */
function stretches(measureNumbers: ReadonlySet<number>): MeasureRange[] {
  return [...measureNumbers].flatMap((first) => {
    const found: MeasureRange[] = [];
    for (
      let last = first;
      measureNumbers.has(last) && last - first < longestSpot;
      last++
    )
      found.push({ first, last });
    return found;
  });
}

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
