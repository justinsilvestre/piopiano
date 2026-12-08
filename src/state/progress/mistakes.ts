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
  const positions = new Map(
    steps.map((step, position) => [step.index, position]),
  );
  const counts = new Map<number, number>();
  for (const stepMistakes of mistakes) {
    const position = positions.get(stepMistakes.step);
    const step = position === undefined ? undefined : steps[position];
    if (position === undefined || step === undefined) continue;
    const notes = requiredNotes(hands, step);
    const count = mistakeCount(
      notes,
      handReferenceNotes(hands, steps, position),
      stepMistakes,
    );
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
  notes: readonly Step.Note[],
  referenceNotes: readonly Step.Note[],
  stepMistakes: StepMistakes,
): number {
  const wrongHands = [...new Set(stepMistakes.wrong)].map((midi) =>
    handOfKey(midi, notes, referenceNotes),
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
 * The hand a key played at a step belongs to, or `undefined` when there are no notes to tell.
 * When the key lies an exact number of octaves from notes struck at the step by one hand only, it is that hand's, as a slip by an octave.
 * Otherwise it is the hand of the note nearest to it in pitch among the reference notes, which tell where each hand is,
 * by default the struck notes themselves.
 */
export function handOfKey(
  midi: number,
  struckNotes: readonly Step.Note[],
  referenceNotes: readonly Step.Note[] = struckNotes,
): Hand | undefined {
  const octaveHands = new Set(
    struckNotes
      .filter((note) => (note.midi - midi) % 12 === 0)
      .map((note) => note.hand),
  );
  return octaveHands.size === 1
    ? [...octaveHands][0]
    : sortBy((note) => Math.abs(note.midi - midi), referenceNotes)[0]?.hand;
}

/**
 * The notes that tell where each of the given hands is at the step at `position` among `steps`, for finding the hand a wrong key belongs to:
 * the hand's notes at the step, or, for a hand without notes there, the notes it played last before it, such as a chord it still holds,
 * or, when it has not played yet, the notes it plays first after it.
 */
export function handReferenceNotes(
  hands: Hands,
  steps: readonly Step.Step[],
  position: number,
): readonly Step.Note[] {
  return (["RightHand", "LeftHand"] as const).flatMap((hand) => {
    const handNotes = (step: Step.Step) =>
      Step.notesFor(hands, step).filter((note) => note.hand === hand);
    const nearest =
      steps
        .slice(0, position + 1)
        .reverse()
        .find((step) => handNotes(step).length > 0) ??
      steps.slice(position + 1).find((step) => handNotes(step).length > 0);
    return nearest === undefined ? [] : handNotes(nearest);
  });
}
