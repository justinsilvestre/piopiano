import {
  handOfKey,
  requiredNotes,
  type StepMistakes,
} from "#state/progress/mistakes.ts";
import type { MeasureRange } from "#state/progress/troubleSpot.ts";
import type { Hand, Hands } from "#state/score/hand.ts";
import type * as Step from "#state/score/step.ts";

/**
 * The one hand that made every mistake within the given measures of a run with the given hands,
 * or `undefined` when both hands made some or there were none.
 * It is also `undefined` when only one hand has notes in those measures, since then there is no other hand to leave out.
 * A missed note belongs to the hand that plays it. A wrong key belongs to the hand whose notes struck at its step lie nearest in pitch.
 */
export function handAtFault(
  hands: Hands,
  steps: readonly Step.Step[],
  measures: MeasureRange,
  mistakes: readonly StepMistakes[],
): Hand | undefined {
  const stepsWithin = steps.filter((step) => isWithin(measures, step));
  if (!hasBothHands(stepsWithin)) return undefined;
  const stepsByIndex = new Map(stepsWithin.map((step) => [step.index, step]));
  const faulty = new Set<Hand | undefined>();
  for (const stepMistakes of mistakes) {
    const step = stepsByIndex.get(stepMistakes.step);
    if (step === undefined) continue;
    const notes = requiredNotes(hands, step);
    for (const midi of [...stepMistakes.wrong, ...stepMistakes.missed])
      faulty.add(handOfKey(midi, notes));
  }
  return faulty.size === 1 ? [...faulty][0] : undefined;
}

function isWithin(measures: MeasureRange, step: Step.Step): boolean {
  return (
    step.measureNumber >= measures.first && step.measureNumber <= measures.last
  );
}

function hasBothHands(steps: readonly Step.Step[]): boolean {
  const notes = steps.flatMap((step) => step.notes);
  return (
    notes.some((note) => note.hand === "RightHand") &&
    notes.some((note) => note.hand === "LeftHand")
  );
}
