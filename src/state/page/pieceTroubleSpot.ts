/** Practicing the trouble spot of a run on its own, and going back to the section it was found in. */

import { equals } from "#core/equals.ts";
import { type Review, within } from "#state/page/pieceReview.ts";
import { handAtFault } from "#state/progress/handAtFault.ts";
import { type MeasureRange, troubleSpot } from "#state/progress/troubleSpot.ts";
import type { Hand, Hands } from "#state/score/hand.ts";
import * as Step from "#state/score/step.ts";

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
 * It is offered as `offerFor` gives it.
 */
export function offer(
  review: Review,
  pieceSteps: readonly Step.Step[],
): Offer | undefined {
  const spot = troubleSpot(review.hands, review.steps, review.mistakes);
  return spot === undefined
    ? undefined
    : offerFor(spot, review, review.steps, pieceSteps);
}

/**
 * The trouble spot of a run over a larger trouble spot to practice, or `undefined` when there is none.
 * Only the mistakes within the larger spot count, and the offer stays within it, as `insideOf` keeps it.
 */
export function offerWithin(
  larger: MeasureRange,
  review: Review,
  pieceSteps: readonly Step.Step[],
): Offer | undefined {
  const inside = within(larger, review);
  const spot = troubleSpot(inside.hands, inside.steps, inside.mistakes);
  const offered =
    spot === undefined
      ? undefined
      : offerFor(spot, review, review.steps, pieceSteps);
  return offered === undefined ? undefined : insideOf(larger, offered);
}

/**
 * An offer made during a run over a larger trouble spot, kept within that spot:
 * without its lead-in measure when that lies before the larger spot,
 * or `undefined` when it reaches past the larger spot or covers all of it.
 */
export function insideOf(
  larger: MeasureRange,
  offer: Offer,
): Offer | undefined {
  const range = {
    first: Math.max(offer.range.first, larger.first),
    last: offer.range.last,
  };
  return range.last > larger.last || equals(range, larger)
    ? undefined
    : { ...offer, range };
}

/**
 * The given measures of a run to practice, or `undefined` when practicing them is no different from going again.
 * They are offered together with the measure played just before them, when that is the measure printed before them,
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
    first: leadIn(spot, pieceSteps) ?? spot.first,
    last: spot.last,
  };
  const runCount = new Set(runSteps.map((step) => step.measureNumber)).size;
  if (range.last - range.first + 1 > runCount / 2) return undefined;
  const hand = handAtFault(review.hands, review.steps, spot, review.mistakes);
  return { range, hands: hand === undefined ? review.hands : handOnly(hand) };
}

/**
 * The printed number of the measure to come into a spot from: the measure played just before the spot's first step,
 * when it is the measure printed before it and practicing from it leads into that same step.
 * A spot after a jump, such as a second ending, has none.
 */
function leadIn(
  spot: MeasureRange,
  pieceSteps: readonly Step.Step[],
): number | undefined {
  const first = Step.inSectionOnce(spot.first, spot.last, pieceSteps)[0];
  const before = pieceSteps.find(
    (step) => step.index === (first?.index ?? 0) - 1,
  );
  if (
    first === undefined ||
    before === undefined ||
    before.measureIndex !== first.measureIndex - 1 ||
    before.measureNumber >= spot.first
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
