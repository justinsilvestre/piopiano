/** General rules about harmonic functions, progressions, and cadences. */
import type { GeneralRule } from "#state/harmonicAnalysis/patterns/generalRule.ts";
import { burstein } from "#state/harmonicAnalysis/patterns/pattern.ts";

export const functionRules: readonly GeneralRule[] = [
  {
    id: "dominant-seventh-after-triad",
    statement:
      "V often moves to V⁷, which makes the dominant's need to resolve more urgent; V⁷ moving back to V is avoided, since its seventh would not resolve. V then V⁷ is usually labelled simply V⁸⁻⁷.",
    citation: burstein(168),
    patternIds: ["dominant-function", "seventh-DominantSeventh"],
    kind: "Succession",
  },
  {
    id: "first-inversions-mid-phrase",
    statement:
      "I⁶ and V⁶ appear toward the beginning or middle of a phrase rather than at its end, giving the bass more motion.",
    citation: burstein(175),
    patternIds: ["tonic-function", "dominant-function", "phrase"],
    kind: "Placement",
  },
  {
    id: "first-inversion-tonic-to-cadence",
    statement:
      "I⁶ may be followed by any harmony, and frequently leads to V in root position in a half or authentic cadence.",
    citation: burstein(176),
    patternIds: ["tonic-function", "authentic-cadence", "half-cadence"],
    kind: "Succession",
  },
  {
    id: "evaded-cadence-melody",
    statement:
      "An evaded cadence often comes with a sudden shift or break in the melody.",
    citation: burstein(177),
    patternIds: ["evaded-cadence"],
    kind: "CoOccurrence",
  },
  {
    id: "inverted-dominant-sevenths-resolve",
    statement:
      "V⁶₅, with the leading tone in the bass, resolves to I in root position, and V⁴₂, with the seventh in the bass, resolves to I⁶, so that the bass resolves as its tendency tone must.",
    citation: burstein(187),
    patternIds: [
      "dominant-function",
      "seventh-DominantSeventh",
      "tonic-function",
    ],
    kind: "Succession",
  },
  {
    id: "inverted-dominant-sevenths-embellish",
    statement:
      "V⁶₅ and V⁴₂ often move to the tonic with neighbor or incomplete-neighbor motion in the bass, and may be heard as embellishing the tonic harmony.",
    citation: burstein(191),
    patternIds: ["dominant-function", "tonic-function"],
    kind: "Succession",
  },
  {
    id: "embellishing-dominants-not-at-cadences",
    statement:
      "V⁴₃ and vii°⁶ usually lead to I or I⁶ with stepwise motion in every voice, so they embellish the tonic and do not appear at cadences.",
    citation: burstein(198),
    patternIds: [
      "passing-dominant-chord",
      "neighbor-dominant-chord",
      "authentic-cadence",
    ],
    kind: "Placement",
  },
  {
    id: "subdominant-not-phrase-end",
    statement:
      "IV, ii⁶, and ii⁶₅ do not end a phrase, but they lead very effectively to a root-position dominant in an authentic or half cadence.",
    citation: burstein(215),
    patternIds: ["subdominant-function", "authentic-cadence", "half-cadence"],
    kind: "Placement",
  },
  {
    id: "subdominant-secures-key",
    statement:
      "Tonic, subdominant, dominant, tonic uses every note of the key, so it typically establishes the key more securely than tonic, dominant, tonic.",
    citation: burstein(212),
    patternIds: ["subdominant-function", "key-major", "key-minor"],
    kind: "CoOccurrence",
  },
  {
    id: "four-before-two",
    statement:
      "Before V, IV may be followed by ii⁶, which together elaborate a single subdominant harmony; ii⁶ followed by IV is far less common.",
    citation: burstein(216),
    patternIds: ["subdominant-function"],
    kind: "Succession",
  },
  {
    id: "phrase-begins-on-tonic",
    statement:
      "A phrase typically begins with the tonic triad in root position.",
    citation: burstein(112),
    patternIds: ["phrase", "tonic-function"],
    kind: "Placement",
  },
  {
    id: "phrase-ends-in-cadence",
    statement:
      "A phrase almost always ends either with V or V⁷ in root position moving to I in root position, or on V in root position.",
    citation: burstein(112),
    patternIds: ["phrase", "authentic-cadence", "half-cadence"],
    kind: "Placement",
  },
  {
    id: "common-cadences",
    statement:
      "The half cadence and the perfect and imperfect authentic cadences are by far the most common cadences. Authentic cadences sound more conclusive than half cadences, and perfect ones more than imperfect ones.",
    citation: burstein(113),
    patternIds: [
      "half-cadence",
      "perfect-authentic-cadence",
      "imperfect-authentic-cadence",
    ],
    kind: "Frequency",
  },
  {
    id: "tonic-dominant-tonic",
    statement:
      "A stable tonic very often moves to an unstable dominant and back to the tonic. Inversions of the tonic and dominant are especially likely in the middle of a phrase.",
    citation: burstein(115),
    patternIds: ["tonic-function", "dominant-function"],
    kind: "Succession",
  },
  {
    id: "subdominant-leads-to-dominant",
    statement:
      "A subdominant chord often leads to a dominant, after repeating or moving to another subdominant chord. A dominant moving to a subdominant is very unusual.",
    citation: burstein(117),
    patternIds: ["subdominant-function", "dominant-function"],
    kind: "Succession",
  },
  {
    id: "functional-patterns",
    statement:
      "Most tonal music can be heard as a series of tonic–dominant–tonic and tonic–subdominant–dominant–tonic patterns, and tonic–subdominant–tonic is also common.",
    citation: burstein(117),
    patternIds: ["tonic-function", "subdominant-function", "dominant-function"],
    kind: "Succession",
  },
];
