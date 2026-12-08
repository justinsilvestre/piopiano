/**
 * The mistakes of a Learn or Perform run, kept per step, and how many of them each measure holds.
 * A mistake is a wrong key played, or in Perform mode a required note not played in time.
 */
import { z } from "zod";
import type { Json } from "#core/json.ts";
import type { Hands } from "#state/score/hand.ts";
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
 * The number of mistakes at a step: one for each wrong key, and one for each missed note,
 * except that a step whose required notes were all missed counts as one mistake.
 */
function mistakeCount(
  hands: Hands,
  step: Step.Step,
  stepMistakes: StepMistakes,
): number {
  const required = Step.requiredMidis(hands, step);
  const isAllMissed =
    required.length > 0 &&
    required.every((midi) => stepMistakes.missed.includes(midi));
  return (
    stepMistakes.wrong.length + (isAllMissed ? 1 : stepMistakes.missed.length)
  );
}
