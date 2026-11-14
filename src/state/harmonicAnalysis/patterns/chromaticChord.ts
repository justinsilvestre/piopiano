/** Chromatic chords with names of their own: borrowed chords, the Neapolitan, augmented sixth chords, augmented triads, and common-tone chords. */
import {
  burstein,
  kostka,
  type Pattern,
} from "#state/harmonicAnalysis/patterns/pattern.ts";

export const borrowedChord: Pattern = {
  id: "borrowed-chord",
  name: "Borrowed chord",
  layer: "Function",
  definition:
    "In a major key, a chord drawn from the parallel minor, as modal mixture. It works like the diatonic chord on the same degree: iv like IV, ii°⁶ like ii⁶.",
  citation: burstein(392),
  variants: [
    {
      text: "Kostka calls the practice mode mixture, and counts i, ♭VI, iv⁷, ♭III, and ♭VII among the borrowed chords, i and ♭VI the most common.",
      citation: kostka(381),
    },
  ],
  presupposes: ["key-major", "key-minor"],
};

export const picardyThird: Pattern = {
  id: "picardy-third",
  name: "Picardy third",
  layer: "Function",
  definition:
    "In a minor key, the third of the tonic raised at the end of a phrase, so that the phrase's final tonic is a major triad.",
  citation: burstein(399),
  variants: [
    {
      text: "Kostka names the raised third of any tonic triad in a minor key a Picardy third, and finds it ending most minor-mode pieces from the early 1500s to about 1750.",
      citation: kostka(357),
    },
  ],
  presupposes: ["key-minor", "phrase"],
};

export const neapolitanChord: Pattern = {
  id: "neapolitan-chord",
  name: "Neapolitan chord",
  layer: "Function",
  definition:
    "A major triad whose root is the lowered second degree, written ♭II. It has a subdominant function. In first inversion it is the Neapolitan sixth.",
  citation: burstein(402),
  variants: [
    {
      text: "Kostka gives the same chord, which he notes occurs most often in minor and typically in first inversion.",
      citation: kostka(381),
    },
  ],
  presupposes: ["subdominant-function"],
};

export const augmentedSixthChord: Pattern = {
  id: "augmented-sixth-chord",
  name: "Augmented sixth chord",
  layer: "Function",
  definition:
    "A chord over the lowered sixth degree in the bass with the raised fourth degree above it, an augmented sixth that resolves outward to the octave on the fifth degree, leading to V in root position. Its types are the Italian, French, and German.",
  citation: burstein(410),
  variants: [
    {
      text: "Kostka counts augmented sixth chords as pre-dominant chords, whose bass is usually but not always the lowered sixth degree.",
      citation: kostka(382),
    },
  ],
  presupposes: ["dominant-function"],
};

export const augmentedChord: Pattern = {
  id: "augmented-chord",
  name: "Augmented chord",
  layer: "Function",
  definition:
    "A major triad, most often I, IV, or V, whose fifth is raised by an accidental, making an augmented triad.",
  citation: burstein(427),
  variants: [
    {
      text: "Kostka calls V⁺ the augmented dominant, and finds it resolving only to a major tonic.",
      citation: kostka(422),
    },
  ],
  presupposes: ["triad-Augmented"],
};

export const commonToneDiminishedSeventh: Pattern = {
  id: "common-tone-diminished-seventh",
  name: "Common-tone diminished seventh chord",
  layer: "Function",
  definition:
    "A diminished seventh chord that embellishes a triad by sustaining its root while its third and fifth are decorated by chromatic neighbors. It takes no Roman numeral.",
  citation: burstein(431),
  variants: [
    {
      text: "Kostka lets it come before or after the chord it embellishes, or pass between two chords, and names its target a major triad or dominant seventh chord whose root is a note of the diminished seventh. Followed by V or I⁶₄ rather than I, the same chord is vii°⁷/V.",
      citation: kostka(429),
    },
  ],
  presupposes: ["seventh-DiminishedSeventh", "neighbor-chord"],
};

export const chromaticChordPatterns: readonly Pattern[] = [
  borrowedChord,
  picardyThird,
  neapolitanChord,
  augmentedSixthChord,
  augmentedChord,
  commonToneDiminishedSeventh,
];
