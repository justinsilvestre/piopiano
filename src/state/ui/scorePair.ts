/** A piece's Learn and Perform scores in a list, each with its mode above the medal and percentage. */

import type { Mode } from "#state/progress/attempt.ts";
import type { Score } from "#state/progress/score.ts";

/** The scores as `shown` in `#state/progress/score.ts` gives them. */
export type Scores = Readonly<{
  learn: Score | undefined;
  perform: Score | undefined;
}>;

/** The modes to show, each with its score if it has one. Learn is left out when the Perform score vouches for it. */
export function shownModes(
  scores: Scores,
): readonly (readonly [Mode, Score | undefined])[] {
  if (scores.learn === undefined && scores.perform !== undefined)
    return [["PerformMode", scores.perform]];
  return [
    ["LearnMode", scores.learn],
    ["PerformMode", scores.perform],
  ];
}

export function modeClass(mode: Mode): string {
  return mode === "LearnMode" ? "learn" : "perform";
}
