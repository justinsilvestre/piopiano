/** General rules about chords and their Roman numerals. */
import type { GeneralRule } from "#state/harmonicAnalysis/patterns/generalRule.ts";
import { burstein } from "#state/harmonicAnalysis/patterns/pattern.ts";

const SEVENTH_CHORDS = [
  "seventh-MajorSeventh",
  "seventh-DominantSeventh",
  "seventh-MinorSeventh",
  "seventh-HalfDiminishedSeventh",
  "seventh-DiminishedSeventh",
];

export const chordRules: readonly GeneralRule[] = [
  {
    id: "minor-dominant-uses-leading-tone",
    statement:
      "In a minor key, the chords on the fifth and seventh degrees usually take the raised seventh degree, so that V is major and holds a leading tone. The chord on the third degree ordinarily does not.",
    citation: burstein(72),
    patternIds: ["key-minor", "diatonic-chord"],
    kind: "CoOccurrence",
  },
  {
    id: "common-seventh-chords",
    statement:
      "Seventh chords on the second, fourth, fifth, and seventh degrees are more common than those on the first, third, and sixth.",
    citation: burstein(76),
    patternIds: ["diatonic-chord", ...SEVENTH_CHORDS],
    kind: "Frequency",
  },
  {
    id: "double-the-bass",
    statement:
      "In four-part writing, the bass of a root-position or second-inversion triad is the note most often doubled. In a first-inversion triad, any note can usually be doubled.",
    citation: burstein(89),
    patternIds: ["triad-Major", "triad-Minor", "triad-Diminished"],
    kind: "CoOccurrence",
  },
  {
    id: "tendency-tones-not-doubled",
    statement:
      "The leading tone and the seventh of a seventh chord are not doubled, because each has a strong pull to move by step: the leading tone up, the seventh down.",
    citation: burstein(90),
    patternIds: ["diatonic-chord", ...SEVENTH_CHORDS],
    kind: "CoOccurrence",
  },
];
