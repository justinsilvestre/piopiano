/** A section's details, shown in the section menu in place of the list: its scores for each hand in each mode, the score needed for the next medal, its attempts, and the means to change it. */

import { stringToInt } from "#core/basics.ts";
import type { Model, SectionForm } from "#state/page/piece.ts";
import * as Piece from "#state/page/piece.ts";
import type { Attempt, Mode } from "#state/progress/attempt.ts";
import * as Score from "#state/progress/score.ts";
import type { Hands } from "#state/score/hand.ts";
import type { Key } from "#state/score/key.ts";

/** The best score in a mode. A Learn score counts Perform runs too, since performing a passage shows its notes are learned. */
export function bestOf(
  mode: Mode,
  hands: Hands,
  attempts: readonly Attempt[],
): Score.Score | undefined {
  return mode === "LearnMode"
    ? Score.learned(hands, attempts)
    : Score.best("PerformMode", hands, attempts);
}

/** The score needed for the next medal, such as "Score 95% for Gold". */
export function target(best: Score.Score | undefined): string {
  const next = Score.nextMedal(best);
  if (next === undefined) return "Perfect";
  const [medal, percent] = next;
  return medal === "Perfect"
    ? "Score 100% with no mistakes for Perfect"
    : `Score ${Score.percentLabel(percent)} for ${Score.medalLabel(medal)}`;
}

/** Whether an attempt kept at least one mistake to show on the score. Attempts recorded before mistakes were kept have none. */
export function hasMistakes(attempt: Attempt): boolean {
  return (attempt.mistakes?.length ?? 0) > 0;
}

/** The key the app works out for the measures entered in the form, if they are numbers. */
export function formRangeKey(
  model: Model,
  sectionForm: SectionForm,
): Key | undefined {
  const start = stringToInt(sectionForm.start.trim());
  const end = stringToInt(sectionForm.end.trim());
  return start === undefined || end === undefined
    ? undefined
    : Piece.rangeKey(model, [start, end]);
}
