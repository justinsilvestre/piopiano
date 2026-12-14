/** What the controls docked at the bottom of the score view work out from the score and the user's progress. */

import type { Mode, ScoreState } from "#state/page/piece.ts";
import type { Attempt, Mode as AttemptMode } from "#state/progress/attempt.ts";
import * as Score from "#state/progress/score.ts";
import type { Hands } from "#state/score/hand.ts";

/** A medal to show on a part of the hands button, with the score that earned it. */
export type HandMedal = Readonly<{
  mode: AttemptMode;
  score: Score.Score;
}>;

export function isLoaded(score: ScoreState): boolean {
  return score.kind === "Loaded";
}

/** Whether every note of the loaded score belongs to the same hand. */
export function isOneHanded(score: ScoreState): boolean {
  if (score.kind !== "Loaded") return false;
  const notes = score.steps.flatMap((step) => step.notes);
  const [first, ...rest] = notes;
  return first !== undefined && rest.every((note) => note.hand === first.hand);
}

/**
 * The best medal the given hands have earned in the attempts, or `undefined` when they have earned none.
 * When both modes have a medal, the one of the chosen mode is shown, and Perform while listening.
 */
export function handMedal(
  chosen: Mode,
  hands: Hands,
  attempts: readonly Attempt[],
): HandMedal | undefined {
  return modesByPreference(chosen)
    .map((mode) => ({ mode, score: Score.best(mode, hands, attempts) }))
    .find(
      (medal): medal is HandMedal =>
        medal.score !== undefined && Score.medal(medal.score) !== undefined,
    );
}

function modesByPreference(chosen: Mode): AttemptMode[] {
  return chosen === "Learn"
    ? ["LearnMode", "PerformMode"]
    : ["PerformMode", "LearnMode"];
}
