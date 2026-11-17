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
    "The stable category of chords, to which the music returns. It holds the tonic triad in root position or first inversion, but not in second inversion, which is unstable, nor with a seventh. I⁶ works like I, though it is somewhat less stable.",
  citation: burstein(115),
  variants: [
    {
      text: "Kostka lets vi stand in for I for a moment after V, in a deceptive progression, and then be followed by any chord.",
      citation: kostka(105),
    },
  ],
  presupposes: ["diatonic-chord"],
};

export const dominantFunction: Pattern = {
  id: "dominant-function",
  name: "Dominant function",
  layer: "Function",
  definition:
    "The unstable category of chords that lead back to the tonic. It holds V and V⁷ in any inversion, vii°⁶, which shares its bass and most of its notes with V⁴₃, and the leading-tone seventh chords vii°⁷ and viiø⁷ in any inversion.",
  citation: burstein(246),
  variants: [
    {
      text: "Kostka counts vii° in any position, and its seventh chords, as dominant function too, since they share the leading tone and the fourth degree with V⁷, and moving between them and V is not a change of function.",
      citation: kostka(102),
    },
    {
      text: "Burstein counts a cadential six-four as dominant too: it embellishes the V that follows it, a dominant harmony and not a tonic one.",
      citation: burstein(224),
    },
    {
      text: "Kostka says the cadential I⁶₄ does not stand for a tonic triad; the six-four and the V it leads to together have a dominant function.",
      citation: kostka(135),
    },
  ],
  presupposes: ["diatonic-chord"],
};

export const subdominantFunction: Pattern = {
  id: "subdominant-function",
  name: "Subdominant function",
  layer: "Function",
  definition:
    "The category of chords that lead from the tonic toward the dominant. It holds IV and ii in root position or first inversion, and ii⁷ and IV⁷ in any inversion; in minor, iv, ii°⁶, and iiø⁷.",
  citation: burstein(259),
  variants: [
    {
      text: "Kostka calls this category pre-dominant.",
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
 * The function of a chord with the numeral in its key, if the catalog yet gives it one. Following Kostka's variant, vii° counts as dominant in any position.
 * A seventh chord takes the function of its triad, except on the tonic; a borrowed chord that of the diatonic chord on its degree.
 * The Neapolitan is subdominant, and V with its fifth raised is dominant, following Kostka's augmented dominant.
 * A tonic six-four has no function of its own here: only one heard as cadential is dominant, which depends on the chords around it.
 */
export function functionOf(
  numeral: Numeral,
  chord: Chord,
  bassMember: number,
): HarmonicFunction | undefined {
  if (numeral.kind === "Neapolitan") return "Subdominant";
  if (numeral.kind === "Augmented")
    return numeral.degree === 5 ? "Dominant" : undefined;
  if (numeral.kind !== "Diatonic" && numeral.kind !== "Borrowed")
    return undefined;
  switch (numeral.degree) {
    case 1:
      return bassMember < 2 && ["Major", "Minor"].includes(chord.quality)
        ? "Tonic"
        : undefined;
    case 2:
    case 4:
      return "Subdominant";
    case 5:
      return [
        "Major",
        "DominantSeventh",
        "DominantNinth",
        "DominantMinorNinth",
      ].includes(chord.quality)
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
