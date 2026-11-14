/**
 * Embellishing figures Kostka names beyond the single embellishing tones:
 * the two kinds of incomplete neighbor, figures of two tones, and kinds of suspension and anticipation.
 */
import {
  kostka,
  type Pattern,
} from "#state/harmonicAnalysis/patterns/pattern.ts";

const figure = (
  id: string,
  name: string,
  definition: string,
  page: number,
  presupposes: readonly string[],
): Pattern => ({
  id,
  name,
  layer: "Melody",
  definition,
  citation: kostka(page),
  presupposes,
});

export const appoggiatura = figure(
  "appoggiatura",
  "Appoggiatura",
  "A note outside the chord approached by leap and left by step, usually accented, reached by a rising leap and left by a falling step.",
  205,
  ["incomplete-neighbor-tone"],
);

export const escapeTone = figure(
  "escape-tone",
  "Escape tone",
  "A note outside the chord approached by step and left by leap in the opposite direction.",
  207,
  ["incomplete-neighbor-tone"],
);

export const neighborGroup = figure(
  "neighbor-group",
  "Neighbor group",
  "A tone embellished by its two neighbors in succession, one above and one below in either order: the first an escape tone, the second an appoggiatura, before the tone returns.",
  207,
  ["escape-tone", "appoggiatura"],
);

export const freeAnticipation = figure(
  "free-anticipation",
  "Free anticipation",
  "An anticipation approached and left by leap.",
  209,
  ["anticipation"],
);

export const chainOfSuspensions = figure(
  "chain-of-suspensions",
  "Chain of suspensions",
  "Suspensions in succession, where the resolution of each is the preparation of the next.",
  198,
  ["suspension"],
);

export const bassSuspension = figure(
  "bass-suspension",
  "Bass suspension",
  "A suspension in the bass, held while the chord above changes and resolved down by step, so that the second or ninth it forms with an upper part becomes a third: a 2–3 suspension.",
  196,
  ["suspension"],
);

export const consonantSuspension = figure(
  "consonant-suspension",
  "Consonant suspension",
  "A tone held over into the next chord and resolved down by step like a suspension, though it forms no dissonance with the bass.",
  197,
  ["suspension"],
);

export const embellishingFigurePatterns: readonly Pattern[] = [
  appoggiatura,
  escapeTone,
  neighborGroup,
  freeAnticipation,
  chainOfSuspensions,
  bassSuspension,
  consonantSuspension,
];
