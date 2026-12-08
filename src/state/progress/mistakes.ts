/**
 * The mistakes of a Learn or Perform run, kept per step, and how many of them each measure holds.
 * A mistake is a wrong key played, or in Perform mode a required note not played in time.
 */
import { z } from "zod";
import { sortBy } from "#core/compare.ts";
import type { Json } from "#core/json.ts";
import { sum } from "#core/list.ts";
import type { Hand, Hands } from "#state/score/hand.ts";
import * as Step from "#state/score/step.ts";

/**
 * The mistakes made at one step. `step` is the step's index.
 * `wrong` holds the keys played wrongly there, once for each time they were played, and `missed` the required keys not played in time.
 * A run lists only the steps with at least one mistake.
 */
export type StepMistakes = Readonly<{
  step: number;
  wrong: readonly number[];
  missed: readonly number[];
}>;

export function encode(stepMistakes: StepMistakes): Json {
  return {
    step: stepMistakes.step,
    wrong: stepMistakes.wrong,
    missed: stepMistakes.missed,
  };
}

export const schema = z.object({
  step: z.int(),
  wrong: z.array(z.int()),
  missed: z.array(z.int()),
}) satisfies z.ZodType<StepMistakes>;

/**
 * The number of mistakes in each measure, by printed measure number, for a run with the given hands.
 * A measure played more than once adds up the mistakes of every time.
 * Measures without mistakes, and mistakes at steps not given, are left out.
 */
export function measureMistakeCounts(
  hands: Hands,
  steps: readonly Step.Step[],
  mistakes: readonly StepMistakes[],
): ReadonlyMap<number, number> {
  const stepsByIndex = new Map(steps.map((step) => [step.index, step]));
  const counts = new Map<number, number>();
  for (const stepMistakes of mistakes) {
    const step = stepsByIndex.get(stepMistakes.step);
    if (step === undefined) continue;
    const count = mistakeCount(hands, step, stepMistakes);
    if (count > 0)
      counts.set(
        step.measureNumber,
        (counts.get(step.measureNumber) ?? 0) + count,
      );
  }
  return counts;
}

/**
 * The number of mistakes at a step, added up over the hands.
 * For each hand it is the number of distinct wrong keys belonging to that hand or the number of its notes missed, whichever is larger,
 * where a hand that missed all its notes at the step has missed one.
 */
function mistakeCount(
  hands: Hands,
  step: Step.Step,
  stepMistakes: StepMistakes,
): number {
  const notes = requiredNotes(hands, step);
  const wrongHands = [...new Set(stepMistakes.wrong)].map((midi) =>
    handOfKey(midi, notes),
  );
  const countedHands = new Set<Hand | undefined>([
    ...wrongHands,
    "RightHand",
    "LeftHand",
  ]);
  return sum(
    [...countedHands].map((hand) =>
      Math.max(
        wrongHands.filter((wrongHand) => wrongHand === hand).length,
        missedCount(
          notes.filter((note) => note.hand === hand),
          stepMistakes.missed,
        ),
      ),
    ),
  );
}

/** The number of a hand's notes missed, counting one when all of them were. */
function missedCount(
  handNotes: readonly Step.Note[],
  missed: readonly number[],
): number {
  const missedNotes = handNotes.filter((note) => missed.includes(note.midi));
  return missedNotes.length > 0 && missedNotes.length === handNotes.length
    ? 1
    : missedNotes.length;
}

/** The notes of the given hands struck at a step rather than held over from an earlier one. */
export function requiredNotes(
  hands: Hands,
  step: Step.Step,
): readonly Step.Note[] {
  return Step.notesFor(hands, step).filter((note) => !note.tiedFromPrevious);
}

/**
 * The hand a key played at a step belongs to: the hand of the note nearest to it in pitch among the given notes,
 * or `undefined` when there are none.
 */
export function handOfKey(
  midi: number,
  notes: readonly Step.Note[],
): Hand | undefined {
  return sortBy((note) => Math.abs(note.midi - midi), notes)[0]?.hand;
}
