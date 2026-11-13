/** A Learn or Perform medal with its score, as in "Learn: 88%, Silver". */

import type { Mode } from "#state/progress/attempt.ts";
import * as Attempt from "#state/progress/attempt.ts";
import type { Medal, Score } from "#state/progress/score.ts";
import * as ScoreModule from "#state/progress/score.ts";

/** The mode, the score, and the medal's name, as in "Learn: 88%, Silver", for screen readers. */
export function label(mode: Mode, score: Score | undefined): string {
  return `${Attempt.modeLabel(mode)}: ${scoreText(score)}`;
}

function scoreText(score: Score | undefined): string {
  if (score === undefined) return "not yet scored";
  const medal = ScoreModule.medal(score);
  const medalText =
    medal === undefined ? "" : `, ${ScoreModule.medalLabel(medal)}`;
  return ScoreModule.percentLabel(score.percent) + medalText;
}

export function tierClass(earned: Medal | undefined): string {
  switch (earned) {
    case undefined:
      return "none";
    case "Bronze":
      return "bronze";
    case "Silver":
      return "silver";
    case "Gold":
      return "gold";
    case "Perfect":
      return "perfect";
  }
}
