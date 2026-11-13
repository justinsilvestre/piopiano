/** What the controls docked at the bottom of the score view work out from the score. */

import type { ScoreState } from "#state/page/piece.ts";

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
