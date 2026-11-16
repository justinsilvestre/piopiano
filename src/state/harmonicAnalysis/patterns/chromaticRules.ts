/** General rules about modulation and chromatic harmony. */
import type { GeneralRule } from "#state/harmonicAnalysis/patterns/generalRule.ts";
import { burstein, kostka } from "#state/harmonicAnalysis/patterns/pattern.ts";

export const augmentedSixthResolvesOutward: GeneralRule = {
  id: "augmented-sixth-resolves-outward",
  statement:
    "The two notes of an augmented sixth, the lowered sixth degree and the raised fourth, usually move apart by half step, both to the fifth degree.",
  citation: kostka(383),
  patternIds: ["augmented-sixth-chord"],
  kind: "Succession",
  strength: "Usually",
};

export const chromaticRules: readonly GeneralRule[] = [
  augmentedSixthResolvesOutward,
  {
    id: "modulation-to-dominant-most-common",
    statement:
      "Pieces usually begin and end in the same key, and the most common modulation is to the dominant key. A modulation is rarely shown by a new key signature, only by accidentals.",
    citation: burstein(368),
    patternIds: ["modulation"],
    kind: "Frequency",
  },
  {
    id: "pivot-first-chord-of-new-key",
    statement:
      "In many modulations the first chord in the new key is also a chord of the old one, heard first in the old key and then reinterpreted.",
    citation: burstein(371),
    patternIds: ["modulation", "pivot-chord"],
    kind: "Succession",
  },
  {
    id: "brief-key-change-is-tonicization",
    statement:
      "A few chords in a new key in the middle of a phrase are usually heard as a tonicization rather than a modulation, though there is no strict dividing line.",
    citation: burstein(374),
    patternIds: ["tonicization", "modulation"],
    kind: "Placement",
  },
  {
    id: "closely-related-modulations",
    statement:
      "The most common modulations lead to closely related keys, whose signatures differ from the main key's by at most one sharp or flat.",
    citation: burstein(379),
    patternIds: ["modulation"],
    kind: "Frequency",
  },
  {
    id: "mixture-is-not-modulation",
    statement:
      "A shift to the parallel minor can be powerfully expressive, but it is not a modulation, since the tonic does not change. Borrowed chords typically take the minor third or sixth degree.",
    citation: burstein(391),
    patternIds: ["borrowed-chord", "modulation"],
    kind: "CoOccurrence",
  },
  {
    id: "major-third-in-minor-is-applied",
    statement:
      "In the middle of a phrase in a minor key, a major tonic usually belongs to an applied chord to IV rather than being borrowed. The only common borrowed chord in minor is the Picardy third.",
    citation: burstein(399),
    patternIds: ["picardy-third", "secondary-dominant"],
    kind: "Placement",
  },
  {
    id: "neapolitan-first-inversion-minor",
    statement:
      "♭II usually appears in first inversion, as the Neapolitan sixth, and most often in minor keys, in place of ii°⁶.",
    citation: burstein(402),
    patternIds: ["neapolitan-chord"],
    kind: "Frequency",
  },
  {
    id: "augmented-sixth-before-climactic-dominant",
    statement:
      "In eighteenth-century music, augmented sixth chords frequently come before the dominants of climactic cadences; later music uses them more freely.",
    citation: burstein(410),
    patternIds: ["augmented-sixth-chord", "authentic-cadence", "half-cadence"],
    kind: "Style",
  },
  {
    id: "raised-fifth-resolves-up",
    statement:
      "The raised fifth of an augmented chord tends to resolve up by step, and is not doubled.",
    citation: burstein(427),
    patternIds: ["augmented-chord"],
    kind: "Succession",
  },
  {
    id: "common-tone-sustained",
    statement:
      "When a common-tone chromatic chord resolves, the shared tone is usually sustained while the other voices move as neighbor tones.",
    citation: burstein(431),
    patternIds: ["common-tone-diminished-seventh", "neighbor-tone"],
    kind: "CoOccurrence",
  },
  {
    id: "ninth-resolves-down",
    statement:
      "The ninth of V⁹ tends to resolve down by step, though often the resolution is only implied. V⁹ is most often found in textures of more than four voices.",
    citation: burstein(434),
    patternIds: ["ninth-DominantNinth", "ninth-DominantMinorNinth"],
    kind: "Succession",
  },
  {
    id: "strict-sequences-nineteenth-century",
    statement:
      "Strict chromatic sequences became increasingly popular in nineteenth-century music.",
    citation: burstein(446),
    patternIds: ["strict-chromatic-sequence"],
    kind: "Style",
  },
  {
    id: "common-tone-eases-distant-keys",
    statement:
      "Especially when the shared tone stands out in the melody or bass, a common-tone modulation can ease the way to a distantly related key.",
    citation: burstein(455),
    patternIds: ["common-tone-modulation"],
    kind: "Succession",
  },
];
