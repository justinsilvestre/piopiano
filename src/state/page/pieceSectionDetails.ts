/** A section's details, shown in the section menu in place of the list: its scores for each hand in each mode, the score needed for the next medal, its attempts, and the means to change it. */

import { idiv, stringToInt } from "#core/basics.ts";
import type { Posix, Zone } from "#core/time.ts";
import type { Section } from "#state/library/section.ts";
import * as Section_ from "#state/library/section.ts";
import type { Model, SectionForm } from "#state/page/piece.ts";
import * as Piece from "#state/page/piece.ts";
import type { Attempt, Mode } from "#state/progress/attempt.ts";
import * as Score from "#state/progress/score.ts";
import type { Hands } from "#state/score/hand.ts";
import type { Key } from "#state/score/key.ts";
import * as Format from "#state/ui/format.ts";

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

/** The measures a section covers, such as "Measures 5–12", or "Measure 5" for one measure. */
export function rangeLabel(section: Section): string {
  return Section_.rangeName(section.startMeasure, section.endMeasure);
}

/** When an attempt began, to the second when another of the attempts, which include it, began in the same minute, so that the two can be told apart. */
export function attemptTime(
  zone: Zone,
  attempt: Attempt,
  attempts: readonly Attempt[],
): string {
  const sharesMinute =
    attempts.filter(
      (other) => minuteOf(other.startedAt) === minuteOf(attempt.startedAt),
    ).length > 1;
  return sharesMinute
    ? Format.dateAndTimeWithSeconds(zone, attempt.startedAt)
    : Format.dateAndTime(zone, attempt.startedAt);
}

function minuteOf(time: Posix): number {
  return idiv(time, 60000);
}

/** An attempt's score, with the measure it began at when it began partway through its section, as in "90% from m. 10". */
export function scoreLabel(attempt: Attempt): string {
  const percent = Score.percentLabel(Score.ofAttempt(attempt).percent);
  return attempt.partialFrom === undefined
    ? percent
    : `${percent} from m. ${attempt.partialFrom}`;
}
