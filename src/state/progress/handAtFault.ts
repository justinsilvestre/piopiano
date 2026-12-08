import { sortBy } from "#core/compare.ts";
import type { StepMistakes } from "#state/progress/mistakes.ts";
import type { MeasureRange } from "#state/progress/troubleSpot.ts";
import type { Hand, Hands } from "#state/score/hand.ts";
import * as Step from "#state/score/step.ts";

/**
 * The one hand that made every mistake within the given measures of a run with the given hands,
 * or `undefined` when both hands made some or there were none.
 * A missed note belongs to the hand that plays it. A wrong key belongs to the hand whose notes struck at its step lie nearest in pitch.
 */
export function handAtFault(
  hands: Hands,
  steps: readonly Step.Step[],
  measures: MeasureRange,
  mistakes: readonly StepMistakes[],
): Hand | undefined {
  const stepsByIndex = new Map(steps.map((step) => [step.index, step]));
  const faulty = new Set<Hand | undefined>();
  for (const stepMistakes of mistakes) {
    const step = stepsByIndex.get(stepMistakes.step);
    if (step === undefined || !isWithin(measures, step)) continue;
    const notes = Step.notesFor(hands, step).filter(
      (note) => !note.tiedFromPrevious,
    );
    for (const midi of [...stepMistakes.wrong, ...stepMistakes.missed])
      faulty.add(nearestHand(midi, notes));
  }
  return faulty.size === 1 ? [...faulty][0] : undefined;
}

function isWithin(measures: MeasureRange, step: Step.Step): boolean {
  return (
    step.measureNumber >= measures.first && step.measureNumber <= measures.last
  );
}

/** The hand of the note nearest in pitch to a key, which for a missed note is the note itself. */
function nearestHand(
  midi: number,
  notes: readonly Step.Note[],
): Hand | undefined {
  return sortBy((note) => Math.abs(note.midi - midi), notes)[0]?.hand;
}
