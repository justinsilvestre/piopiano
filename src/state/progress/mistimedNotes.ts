import {
  handOfKey,
  requiredNotes,
  type StepMistakes,
} from "#state/progress/mistakes.ts";
import type { Hand, Hands } from "#state/score/hand.ts";
import type { Step } from "#state/score/step.ts";

/**
 * The mistakes of a run with the given hands over the given steps, in the order they were played,
 * without the wrong keys that were notes played out of time.
 * Such a key has the pitch of a note missed at the step just before or after where the same hand plays,
 * so it counts only as that missed note.
 * A key belongs to a hand when `handOfKey` gives it that hand among the notes struck at its own step, or when that hand strikes none there.
 */
export function withoutMistimedNotes(
  hands: Hands,
  steps: readonly Step[],
  mistakes: readonly StepMistakes[],
): StepMistakes[] {
  const missedByStep = new Map(
    mistakes.map((stepMistakes) => [stepMistakes.step, stepMistakes.missed]),
  );
  const isMistimed = (position: number, midi: number) =>
    (["RightHand", "LeftHand"] as const).some((hand) =>
      isMistimedIn(hand, { hands, steps, missedByStep }, position, midi),
    );
  return mistakes
    .map((stepMistakes) => {
      const position = steps.findIndex(
        (step) => step.index === stepMistakes.step,
      );
      return {
        ...stepMistakes,
        wrong: stepMistakes.wrong.filter((midi) => !isMistimed(position, midi)),
      };
    })
    .filter(
      (stepMistakes) =>
        stepMistakes.wrong.length > 0 || stepMistakes.missed.length > 0,
    );
}

type Run = Readonly<{
  hands: Hands;
  steps: readonly Step[];
  missedByStep: ReadonlyMap<number, readonly number[]>;
}>;

/** Whether a wrong key at the step at the given position is a note of the given hand missed at a neighboring step. */
function isMistimedIn(
  hand: Hand,
  run: Run,
  position: number,
  midi: number,
): boolean {
  const step = run.steps[position];
  if (step === undefined) return false;
  const notes = requiredNotes(run.hands, step);
  if (
    notes.some((note) => note.hand === hand) &&
    handOfKey(midi, notes) !== hand
  )
    return false;
  return [-1, 1].some((direction) => {
    const neighbor = nearestPlaying(hand, run, position, direction);
    return (
      neighbor !== undefined &&
      (run.missedByStep.get(neighbor.index) ?? []).includes(midi) &&
      requiredNotes(run.hands, neighbor).some(
        (note) => note.hand === hand && note.midi === midi,
      )
    );
  });
}

/** The nearest step before (direction -1) or after (direction 1) the given position at which the given hand plays. */
function nearestPlaying(
  hand: Hand,
  run: Run,
  position: number,
  direction: number,
): Step | undefined {
  for (
    let at = position + direction;
    at >= 0 && at < run.steps.length;
    at += direction
  ) {
    const step = run.steps[at];
    if (
      step !== undefined &&
      requiredNotes(run.hands, step).some((note) => note.hand === hand)
    )
      return step;
  }
  return undefined;
}
