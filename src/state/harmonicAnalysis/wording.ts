/** The words the analysis screen uses for layers, kinds of revision, and amounts of support. */
import type { Layer, RevisionKind } from "#state/harmonicAnalysis/analysis.ts";
import { SET_ASIDE_BELOW } from "#state/harmonicAnalysis/belief.ts";

export function layerName(layer: Layer): string {
  switch (layer) {
    case "Melody":
      return "Notes";
    case "Voice":
      return "Voices";
    case "Harmony":
      return "Chords";
    case "Function":
      return "Numerals";
    case "Key":
      return "Key";
    case "Cadence":
      return "Cadences";
    case "Phrase":
      return "Phrases";
  }
}

/** What a revision of the given kind did, as a word or two for a badge. */
export function kindName(kind: RevisionKind): string {
  switch (kind) {
    case "Emergence":
      return "New";
    case "Strengthening":
      return "Stronger";
    case "Weakening":
      return "Weaker";
    case "Reclassification":
      return "Heard differently";
    case "Resegmentation":
      return "Boundary moved";
    case "Recontextualization":
      return "New context";
    case "Recovery":
      return "Back in favor";
    case "Boundary":
      return "Ends";
    case "Closure":
      return "Ruled out";
  }
}

export function supportWord(support: number): string {
  if (support >= 0.7) return "Well supported";
  if (support >= 0.4) return "Plausible";
  if (support >= SET_ASIDE_BELOW) return "Weak";
  return "Set aside";
}
