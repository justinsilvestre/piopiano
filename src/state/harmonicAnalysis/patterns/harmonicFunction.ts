/**
 * Harmonic functions: the few categories, Tonic, Subdominant, and Dominant, that every chord of a key falls into,
 * and which govern the order in which chords move.
 */
import type { Chord } from "#state/harmonicAnalysis/patterns/chord.ts";
import type { Numeral } from "#state/harmonicAnalysis/patterns/numeral.ts";
import {
  burstein,
  kostka,
  type Pattern,
} from "#state/harmonicAnalysis/patterns/pattern.ts";

export type HarmonicFunction = "Tonic" | "Subdominant" | "Dominant";

export const tonicFunction: Pattern = {
  id: "tonic-function",
  name: "Tonic function",
  layer: "Function",
  definition:
    "The stable category of chords, to which the music returns. It holds the tonic triad in root position or first inversion, but not in second inversion, which is unstable, nor with a seventh.",
  citation: burstein(115),
  presupposes: ["diatonic-chord"],
};

export const dominantFunction: Pattern = {
  id: "dominant-function",
  name: "Dominant function",
  layer: "Function",
  definition:
    "The unstable category of chords that lead back to the tonic. It holds V and V⁷ in any inversion.",
  citation: burstein(115),
  variants: [
    {
      text: "Kostka counts vii° and its seventh chords as dominant function too, since they share the leading tone and the fourth degree with V⁷, and moving between them and V is not a change of function.",
      citation: kostka(102),
    },
  ],
  presupposes: ["diatonic-chord"],
};

export const subdominantFunction: Pattern = {
  id: "subdominant-function",
  name: "Subdominant function",
  layer: "Function",
  definition:
    "The category of chords that lead from the tonic toward the dominant. It holds IV and ii⁶, and more chords that later chapters add.",
  citation: burstein(116),
  variants: [
    {
      text: "Kostka calls this category pre-dominant, and counts ii in root position as well as IV and ii⁶.",
      citation: kostka(103),
    },
  ],
  presupposes: ["diatonic-chord"],
};

export const functionPatterns: readonly Pattern[] = [
  tonicFunction,
  subdominantFunction,
  dominantFunction,
];

/**
 * The function of a chord with the numeral in its key, if the catalog yet gives it one. Following Kostka's variants,
 * vii° counts as dominant and ii in root position as subdominant. A seventh chord takes the function of its triad, except on the tonic.
 */
export function functionOf(
  numeral: Numeral,
  chord: Chord,
  bassMember: number,
): HarmonicFunction | undefined {
  if (numeral.kind !== "Diatonic") return undefined;
  switch (numeral.degree) {
    case 1:
      return bassMember < 2 && ["Major", "Minor"].includes(chord.quality)
        ? "Tonic"
        : undefined;
    case 2:
    case 4:
      return "Subdominant";
    case 5:
      return ["Major", "DominantSeventh"].includes(chord.quality)
        ? "Dominant"
        : undefined;
    case 7:
      return [
        "Diminished",
        "HalfDiminishedSeventh",
        "DiminishedSeventh",
      ].includes(chord.quality)
        ? "Dominant"
        : undefined;
    default:
      return undefined;
  }
}
