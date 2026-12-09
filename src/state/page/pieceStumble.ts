/**
 * Watching a Learn run for a stumble: several mistakes within one measure or two measures side by side,
 * which the app offers to practice without waiting for the run to end.
 */
import { sum } from "#core/list.ts";
import type { Review } from "#state/page/pieceReview.ts";
import * as PieceTroubleSpot from "#state/page/pieceTroubleSpot.ts";
import * as Mistakes from "#state/progress/mistakes.ts";
import type { MeasureRange } from "#state/progress/troubleSpot.ts";
import type * as Step from "#state/score/step.ts";

/** How many mistakes make a stumble. */
const stumbleMistakes = 3;

/**
 * A stumble on offer: what to practice, and the position among the measures the run has reached of the stumble's last measure.
 */
export type Stumble = Readonly<{
  offer: PieceTroubleSpot.Offer;
  measurePosition: number;
}>;

/** The stumble on offer during a run, if any, and the measures of every stumble offered in it so far. */
export type Watch = Readonly<{
  current: Stumble | undefined;
  offered: readonly MeasureRange[];
}>;

export const unwatched: Watch = { current: undefined, offered: [] };

/**
 * The watch once a run has reached the last of the review's steps, which is the step it waits at.
 * A stumble stays on offer until the run moves past the measure after it, or until a new stumble takes its place.
 * Measures already offered in the run are not offered again, and their mistakes do not count toward a new stumble.
 * `runSteps` are all the steps of the run, and `pieceSteps` those of the piece.
 */
export function watched(
  watch: Watch,
  review: Review,
  runSteps: readonly Step.Step[],
  pieceSteps: readonly Step.Step[],
): Watch {
  const visits = measureVisits(review.steps);
  const position = visits.length - 1;
  const current =
    watch.current !== undefined && position > watch.current.measurePosition + 1
      ? undefined
      : watch.current;
  const spot = stumble(review, visits, watch.offered);
  const offer =
    spot === undefined
      ? undefined
      : PieceTroubleSpot.offerFor(spot, review, runSteps, pieceSteps);
  return spot === undefined || offer === undefined
    ? { ...watch, current }
    : {
        current: { offer, measurePosition: position },
        offered: [...watch.offered, spot],
      };
}

/**
 * The measures of a stumble in the last measure reached, alone or with the measure played before it,
 * or `undefined` when there is none or its last measure was offered already.
 * The measure before counts only when it has mistakes too, is the measure written just before, and was not offered already.
 */
function stumble(
  review: Review,
  visits: readonly (readonly Step.Step[])[],
  offered: readonly MeasureRange[],
): MeasureRange | undefined {
  const last = visits.at(-1);
  const lastNumber = last?.[0]?.measureNumber;
  if (last === undefined || lastNumber === undefined) return undefined;
  if (isOffered(lastNumber, offered)) return undefined;
  const lastCount = mistakeCount(review, last);
  const before = visits.at(-2);
  const beforeNumber = before?.[0]?.measureNumber;
  const beforeCount =
    before !== undefined &&
    beforeNumber !== undefined &&
    isWrittenBefore(before, last) &&
    !isOffered(beforeNumber, offered)
      ? mistakeCount(review, before)
      : 0;
  if (lastCount === 0 || lastCount + beforeCount < stumbleMistakes)
    return undefined;
  return {
    first: beforeCount > 0 ? (beforeNumber ?? lastNumber) : lastNumber,
    last: lastNumber,
  };
}

/** The steps grouped by each time the run entered a measure, in the order played. */
function measureVisits(steps: readonly Step.Step[]): (readonly Step.Step[])[] {
  const visits: Step.Step[][] = [];
  for (const step of steps) {
    const visit = visits.at(-1);
    if (visit?.[0]?.measureIndex === step.measureIndex) visit.push(step);
    else visits.push([step]);
  }
  return visits;
}

function mistakeCount(review: Review, visit: readonly Step.Step[]): number {
  const indices = new Set(visit.map((step) => step.index));
  const counts = Mistakes.measureMistakeCounts(
    review.hands,
    review.steps,
    review.mistakes.filter((each) => indices.has(each.step)),
  );
  return sum([...counts.values()]);
}

function isWrittenBefore(
  before: readonly Step.Step[],
  after: readonly Step.Step[],
): boolean {
  const beforeStep = before[0];
  const afterStep = after[0];
  return (
    beforeStep !== undefined &&
    afterStep !== undefined &&
    beforeStep.measureIndex === afterStep.measureIndex - 1 &&
    beforeStep.measureNumber < afterStep.measureNumber
  );
}

function isOffered(
  measureNumber: number,
  offered: readonly MeasureRange[],
): boolean {
  return offered.some(
    (range) => measureNumber >= range.first && measureNumber <= range.last,
  );
}
