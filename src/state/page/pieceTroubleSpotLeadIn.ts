/** The measure to come into a trouble spot from, and the step to start from when going back to what the spot was found in. */

import type { MeasureRange } from "#state/progress/troubleSpot.ts";
import * as Step from "#state/score/step.ts";

/**
 * The printed number of the measure to come into a spot from, or `undefined` when there is none.
 * It is the measure the run played just before the spot's first step, when that measure is also printed just before it
 * and practicing from it leads into that same step.
 * A spot at the measure where the run began, or after a jump such as a second ending, has none.
 */
export function leadIn(
  spot: MeasureRange,
  runSteps: readonly Step.Step[],
  pieceSteps: readonly Step.Step[],
): number | undefined {
  const first = Step.inSectionOnce(spot.first, spot.last, pieceSteps)[0];
  const position = runSteps.findIndex((step) => step.index === first?.index);
  const before = position > 0 ? runSteps[position - 1] : undefined;
  if (
    first === undefined ||
    before === undefined ||
    before.index !== first.index - 1 ||
    !isPrintedBefore(before, first)
  )
    return undefined;
  const practiced = Step.inSectionOnce(
    before.measureNumber,
    spot.last,
    pieceSteps,
  );
  return practiced.some((step) => step.index === first.index) &&
    practiced[0]?.measureNumber === before.measureNumber
    ? before.measureNumber
    : undefined;
}

/**
 * The step to start a run from when going back to a section or larger trouble spot, given its steps
 * and the printed number of the measure where the practice of the trouble spot began.
 * It is the first step of the measure played just before that measure, when it is also the measure printed just before it,
 * or else the first step of that measure, or the first of the steps when that measure lies before them.
 */
export function backStart(
  practiceStart: number,
  steps: readonly Step.Step[],
): Step.Step | undefined {
  const position = steps.findIndex(
    (step) => step.measureNumber === practiceStart,
  );
  const first = steps[position];
  const before = steps[position - 1];
  if (first === undefined) return steps[0];
  if (before === undefined || !isPrintedBefore(before, first)) return first;
  let start = position - 1;
  while (steps[start - 1]?.measureIndex === before.measureIndex) start--;
  return steps[start];
}

/** Whether one step lies in the measure printed just before the measure of another. */
function isPrintedBefore(before: Step.Step, after: Step.Step): boolean {
  return (
    before.measureIndex === after.measureIndex - 1 &&
    before.measureNumber < after.measureNumber
  );
}
