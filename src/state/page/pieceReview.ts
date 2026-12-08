/** The mistakes shown on the score after a run, or for a past attempt chosen in a section's history. */

import { toList } from "#core/dict.ts";
import type { Json } from "#core/json.ts";
import * as Mistakes from "#state/progress/mistakes.ts";
import type { Hands } from "#state/score/hand.ts";
import type { Step } from "#state/score/step.ts";
import * as Format from "#state/ui/format.ts";

/** The mistakes of one run, with the hands it was played with and the steps it went over. */
export type Review = Readonly<{
  hands: Hands;
  steps: readonly Step[];
  mistakes: readonly Mistakes.StepMistakes[];
}>;

/** The measures with mistakes, by printed number in ascending order, each with its number of mistakes. */
export function measureCounts(review: Review): [number, number][] {
  return toList(
    Mistakes.measureMistakeCounts(review.hands, review.steps, review.mistakes),
  );
}

/** Each measure with mistakes and its count, such as "5:2,12:1", or nothing when there is no review. */
export function mistakeMeasuresAttribute(review: Review | undefined): string {
  return review === undefined
    ? ""
    : measureCounts(review)
        .map(([measure, count]) => `${measure}:${count}`)
        .join(",");
}

/** Where the mistakes were made, as in "Mistakes in measures 5, 12, and 13", or `undefined` when there were none. */
export function measuresSentence(review: Review): string | undefined {
  const measures = measureCounts(review).map(([measure]) => String(measure));
  if (measures.length === 0) return undefined;
  return `Mistakes in ${measures.length === 1 ? "measure" : "measures"} ${Format.joinWithAnd(measures)}`;
}

/**
 * The marks for the steps with mistakes, in the form the score sheet paints earlier steps in:
 * missed notes as missed, and on a step with a wrong key, its other notes as wrong. Notes played right are left unmarked.
 */
export function marks(review: Review): Json[] {
  return review.mistakes.map((stepMistakes) => ({
    index: stepMistakes.step,
    correct: [],
    wrong: stepMistakes.wrong,
    missed: stepMistakes.missed,
  }));
}
