/** General rules about keys and their scales. */
import type { GeneralRule } from "#state/harmonicAnalysis/patterns/generalRule.ts";
import { burstein } from "#state/harmonicAnalysis/patterns/pattern.ts";

export const minorSixthFalls: GeneralRule = {
  id: "minor-sixth-falls",
  statement:
    "In a minor key, the sixth degree in its lowered form pulls down by step to the fifth degree where it is heard in a subdominant chord: iv, ii°, or iiø⁷.",
  citation: burstein(219),
  patternIds: ["key-minor"],
  kind: "Succession",
  strength: "Usually",
};

export const keyRules: readonly GeneralRule[] = [
  minorSixthFalls,
  {
    id: "minor-raised-seventh",
    statement:
      "In a minor key, the seventh degree is often raised a half step, which turns it into a leading tone a half step below the tonic.",
    citation: burstein(44),
    patternIds: ["key-minor"],
    kind: "Frequency",
  },
  {
    id: "minor-raised-sixth-with-seventh",
    statement:
      "In a minor key, the sixth degree is raised only together with the seventh, which smooths the wide step between them.",
    citation: burstein(45),
    patternIds: ["key-minor"],
    kind: "CoOccurrence",
  },
  {
    id: "minor-forms-follow-direction",
    statement:
      "In a minor key, a melody rising to the tonic tends to raise the sixth and seventh degrees, and a melody falling from it tends to keep them lowered.",
    citation: burstein(46),
    patternIds: ["key-minor"],
    kind: "Succession",
  },
  {
    id: "relative-keys-share-signature",
    statement:
      "A major key and the minor key whose tonic lies a minor third below share one key signature, so a signature alone points to both.",
    citation: burstein(51),
    patternIds: ["key-signature", "key-major", "key-minor"],
    kind: "CoOccurrence",
  },
];
