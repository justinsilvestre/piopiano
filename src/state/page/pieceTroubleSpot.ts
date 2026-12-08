/** Practicing the trouble spot of a run on its own, and going back to the section it was found in. */

import { maximum } from "#core/list.ts";
import type { Review } from "#state/page/pieceReview.ts";
import { handAtFault } from "#state/progress/handAtFault.ts";
import { type MeasureRange, troubleSpot } from "#state/progress/troubleSpot.ts";
import type { Hand, Hands } from "#state/score/hand.ts";
import type { Step } from "#state/score/step.ts";

/** The measures offered for practice after a run, and the hands to practice them with. */
export type Offer = Readonly<{ range: MeasureRange; hands: Hands }>;

/**
 * A trouble spot being practiced, with the run that found it:
 * its section (`undefined` for the whole piece), mode, hands, and tempo, which going back restores.
 */
export type Practice<Mode> = Readonly<{
  range: MeasureRange;
  sectionId: string | undefined;
  mode: Mode;
  hands: Hands;
  tempoPercent: number;
}>;

/**
 * The trouble spot of a run to practice, or `undefined` when there is none.
 * It is offered together with the measure before it in the piece, and with the one hand that made every mistake in it, if there is one.
 */
export function offer(
  review: Review,
  pieceSteps: readonly Step[],
): Offer | undefined {
  const spot = troubleSpot(review.hands, review.steps, review.mistakes);
  if (spot === undefined) return undefined;
  const hand = handAtFault(review.hands, review.steps, spot, review.mistakes);
  return {
    range: { first: measureBefore(spot.first, pieceSteps), last: spot.last },
    hands: hand === undefined ? review.hands : handOnly(hand),
  };
}

/** The printed number of the measure before the given one, or the given one when none comes before it. */
function measureBefore(measure: number, pieceSteps: readonly Step[]): number {
  return (
    maximum(
      pieceSteps
        .map((step) => step.measureNumber)
        .filter((number) => number < measure),
    ) ?? measure
  );
}

function handOnly(hand: Hand): Hands {
  return hand === "RightHand" ? "RightOnly" : "LeftOnly";
}

/**
 * The steps of a run over a trouble spot: those of its measures, then the first step of the measure that follows in the performance,
 * so that the spot joins the music after it. A spot that ends the piece ends with it.
 */
export function withFollowingStep(
  steps: readonly Step[],
  pieceSteps: readonly Step[],
): readonly Step[] {
  const last = steps.at(-1);
  const following = last === undefined ? undefined : pieceSteps[last.index + 1];
  return following === undefined ||
    following.measureNumber === last?.measureNumber
    ? steps
    : [...steps, following];
}
