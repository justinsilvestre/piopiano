/**
 * Watching a Learn run for a stumble: several mistakes within one measure or two measures side by side,
 * which the app offers to practice without waiting for the run to end.
 */
import { range } from "#core/basics.ts";
import { sum } from "#core/list.ts";
import type { Review } from "#state/page/pieceReview.ts";
import * as PieceTroubleSpot from "#state/page/pieceTroubleSpot.ts";
import * as Mistakes from "#state/progress/mistakes.ts";
import { longestSpot, type MeasureRange } from "#state/progress/troubleSpot.ts";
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
 * A measure already offered in the run never brings up a new stumble, and its mistakes do not count toward one,
 * but a new stumble just after it widens the offer to take it in.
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
  const found = stumbleSpots(review, visits, watch.offered)
    .map((spot) => ({
      spot,
      offer: PieceTroubleSpot.offerFor(spot, review, runSteps, pieceSteps),
    }))
    .find(({ offer }) => offer !== undefined);
  return found?.offer === undefined
    ? { ...watch, current }
    : {
        current: { offer: found.offer, measurePosition: position },
        offered: [...watch.offered, found.spot],
      };
}

/**
 * The measures a stumble in the last measure reached may cover, widest first, or none when there is no stumble.
 * The widest reaches back from the stumble over the measures played just before it, as long as each has a mistake,
 * is the measure written just before the next, and the measures stay within the length of a trouble spot.
 * The others leave out its earliest measures one at a time, down to the stumble itself.
 */
function stumbleSpots(
  review: Review,
  visits: readonly (readonly Step.Step[])[],
  offered: readonly MeasureRange[],
): MeasureRange[] {
  const lastNumber = visits.at(-1)?.[0]?.measureNumber;
  const stumbleLength = stumbleVisits(review, visits, offered);
  if (lastNumber === undefined || stumbleLength === 0) return [];
  const reachLength = reachedVisits(review, visits, stumbleLength);
  return range(stumbleLength, reachLength)
    .reverse()
    .map((length) => ({
      first: visits.at(-length)?.[0]?.measureNumber ?? lastNumber,
      last: lastNumber,
    }));
}

/**
 * How many of the last visits make a stumble: the last measure reached, alone or with the measure played before it,
 * or 0 when there is none or the last measure was offered already.
 * The measure before counts only when it has mistakes too, is the measure written just before, and was not offered already.
 */
function stumbleVisits(
  review: Review,
  visits: readonly (readonly Step.Step[])[],
  offered: readonly MeasureRange[],
): number {
  const last = visits.at(-1);
  const lastNumber = last?.[0]?.measureNumber;
  if (last === undefined || lastNumber === undefined) return 0;
  if (isOffered(lastNumber, offered)) return 0;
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
  if (lastCount === 0 || lastCount + beforeCount < stumbleMistakes) return 0;
  return beforeCount > 0 ? 2 : 1;
}

/**
 * How many of the last visits a stumble over `stumbleLength` of them reaches back to,
 * whether or not the measures it reaches were offered already.
 */
function reachedVisits(
  review: Review,
  visits: readonly (readonly Step.Step[])[],
  stumbleLength: number,
): number {
  let length = stumbleLength;
  while (length < longestSpot) {
    const earlier = visits.at(-(length + 1));
    const next = visits.at(-length);
    if (
      earlier === undefined ||
      next === undefined ||
      !isWrittenBefore(earlier, next) ||
      mistakeCount(review, earlier) === 0
    )
      break;
    length++;
  }
  return length;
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
