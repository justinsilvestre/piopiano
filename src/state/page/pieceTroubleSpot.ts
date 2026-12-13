/** Practicing the trouble spot of a run on its own, and going back to the section it was found in. */

import { equals } from "#core/equals.ts";
import type { Review } from "#state/page/pieceReview.ts";
import { leadIn } from "#state/page/pieceTroubleSpotLeadIn.ts";
import { handAtFault } from "#state/progress/handAtFault.ts";
import { type MeasureRange, troubleSpot } from "#state/progress/troubleSpot.ts";
import type { Hand, Hands } from "#state/score/hand.ts";
import * as Step from "#state/score/step.ts";

/**
 * A trouble spot offered for practice: the measures of the spot itself,
 * the measures to practice, which may begin one measure earlier to come into the spot from,
 * the hands to practice them with, and the one hand those are when they leave out the other hand the run played with.
 */
export type Offer = Readonly<{
  spot: MeasureRange;
  range: MeasureRange;
  hands: Hands;
  switchesTo: Hand | undefined;
}>;

/**
 * A trouble spot being practiced, as the measures of the spot and the measures practiced, with the run that found it:
 * its section (`undefined` for the whole piece), mode, hands, and tempo, which going back restores.
 */
export type Practice<Mode> = Readonly<{
  spot: MeasureRange;
  range: MeasureRange;
  sectionId: string | undefined;
  mode: Mode;
  hands: Hands;
  tempoPercent: number;
}>;

/**
 * The trouble spot of a run to practice, or `undefined` when there is none.
 * In a run over a larger trouble spot, given as `larger`, only the mistakes within that spot count,
 * and the offer stays within it, as `insideOf` keeps it.
 * Mistakes count as `counted` gives them, and the spot is offered as `offerFor` gives it.
 */
export function offer(
  review: Review,
  pieceSteps: readonly Step.Step[],
  larger?: MeasureRange,
): Offer | undefined {
  const inside = counted(larger, review);
  const spot = troubleSpot(inside.hands, inside.steps, inside.mistakes);
  const offered =
    spot === undefined
      ? undefined
      : offerFor(spot, inside, review.steps, pieceSteps);
  return offered === undefined || larger === undefined
    ? offered
    : insideOf(larger, offered);
}

/**
 * The review with only the mistakes that count toward a trouble spot:
 * none in the first measure of a run that came into it cold,
 * and, in a run over a larger trouble spot, only those within that spot itself,
 * leaving out its lead-in measure and the measure it joins into.
 */
export function counted(
  larger: MeasureRange | undefined,
  review: Review,
): Review {
  const cold = review.coldStart === true ? firstVisit(review.steps) : [];
  const coldIndices = new Set(cold.map((step) => step.index));
  const kept = new Set(
    review.steps
      .filter(
        (step) =>
          !coldIndices.has(step.index) &&
          (larger === undefined ||
            (step.measureNumber >= larger.first &&
              step.measureNumber <= larger.last)),
      )
      .map((step) => step.index),
  );
  return {
    ...review,
    mistakes: review.mistakes.filter((each) => kept.has(each.step)),
  };
}

/** The steps from the first of the given ones up to the first step of another measure. */
function firstVisit(steps: readonly Step.Step[]): readonly Step.Step[] {
  const end = steps.findIndex(
    (step) => step.measureIndex !== steps[0]?.measureIndex,
  );
  return end < 0 ? steps : steps.slice(0, end);
}

/**
 * An offer made during a run over a larger trouble spot, or `undefined` when its spot reaches past the larger spot or is all of it.
 * The offer may still begin at the larger spot's lead-in measure.
 */
export function insideOf(
  larger: MeasureRange,
  offer: Offer,
): Offer | undefined {
  return offer.spot.first < larger.first ||
    offer.spot.last > larger.last ||
    equals(offer.spot, larger)
    ? undefined
    : offer;
}

/**
 * The given measures of a run to practice, or `undefined` when practicing them is no different from going again.
 * They are offered together with the lead-in measure `leadIn` gives,
 * and with the one hand that made every mistake in them, if there is one.
 * They are offered only when the measures to practice are at most half the distinct measures of `runSteps`.
 */
export function offerFor(
  spot: MeasureRange,
  review: Review,
  runSteps: readonly Step.Step[],
  pieceSteps: readonly Step.Step[],
): Offer | undefined {
  const range = {
    first: leadIn(spot, review.steps, pieceSteps) ?? spot.first,
    last: spot.last,
  };
  const runCount = new Set(runSteps.map((step) => step.measureNumber)).size;
  if (range.last - range.first + 1 > runCount / 2) return undefined;
  const hand = handAtFault(review.hands, review.steps, spot, review.mistakes);
  const switchesTo = review.hands === "Both" ? hand : undefined;
  return {
    spot,
    range,
    hands: hand === undefined ? review.hands : handOnly(hand),
    switchesTo,
  };
}

function handOnly(hand: Hand): Hands {
  return hand === "RightHand" ? "RightOnly" : "LeftOnly";
}

/**
 * The steps of a run over a trouble spot with the given hands: those of its measures,
 * then the steps of the measure that follows in the performance up to the first in which those hands play,
 * so that the spot joins the music after it.
 * A spot that ends the piece, or is followed by a measure where those hands do not play, ends with its own steps.
 */
export function withFollowingStep(
  hands: Hands,
  steps: readonly Step.Step[],
  pieceSteps: readonly Step.Step[],
): readonly Step.Step[] {
  const last = steps.at(-1);
  if (last === undefined) return steps;
  const following = followingMeasure(last, pieceSteps);
  const playing = following.findIndex(
    (step) => Step.requiredMidis(hands, step).length > 0,
  );
  return playing < 0 ? steps : [...steps, ...following.slice(0, playing + 1)];
}

/** The steps of the measure played after the given step, when it is not in the same measure. */
function followingMeasure(
  last: Step.Step,
  pieceSteps: readonly Step.Step[],
): readonly Step.Step[] {
  const after = pieceSteps.filter((step) => step.index > last.index);
  const measureIndex = after[0]?.measureIndex;
  if (measureIndex === last.measureIndex) return [];
  const end = after.findIndex((step) => step.measureIndex !== measureIndex);
  return end < 0 ? after : after.slice(0, end);
}
