/** General rules about harmonic functions, progressions, and cadences. */
import type { GeneralRule } from "#state/harmonicAnalysis/patterns/generalRule.ts";
import { burstein } from "#state/harmonicAnalysis/patterns/pattern.ts";

export const functionRules: readonly GeneralRule[] = [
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
