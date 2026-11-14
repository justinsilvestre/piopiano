/** A dominant chord whose fifth gives way to the sixth above its root. */
import {
  kostka,
  type Pattern,
} from "#state/harmonicAnalysis/patterns/pattern.ts";

export const dominantWithSubstitutedSixth: Pattern = {
  id: "dominant-with-substituted-sixth",
  name: "Dominant with a substituted sixth",
  layer: "Function",
  definition:
    "V or V⁷ in root position with the sixth above its root, the third degree of the key, in place of its fifth. With a seventh, the seventh lies below the sixth. It sounds like iii⁶ but works as a dominant.",
  citation: kostka(420),
  presupposes: ["dominant-function"],
};
