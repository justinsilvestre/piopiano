/** What the top of the score view says. */

import type { Model, ScoreState } from "#state/page/piece.ts";
import type { Measure } from "#state/score/measure.ts";

export function chosenMark(model: Model): string {
  return model.piece.chosenKey === undefined ? "" : " (your choice)";
}

export const explanation =
  "piopiano works out the key and grade by reading the notes, so they're a good guess, not a final word. If the key looks wrong, you can change it. The grade looks at things like rhythms, chords and leaps, but it can't tell how a piece feels under your hands or how fast you'll really play it.";

export function isLoaded(score: ScoreState): boolean {
  return score.kind === "Loaded";
}

export function loadedMeasures(score: ScoreState): readonly Measure[] {
  return score.kind === "Loaded" ? score.measures : [];
}
