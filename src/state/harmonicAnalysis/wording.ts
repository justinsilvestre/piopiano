/** The words the analysis screen uses for layers, kinds of revision, and how likely a reading is. */
import type {
  Layer,
  RevisionKind,
  Standing,
} from "#state/harmonicAnalysis/analysis.ts";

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
    case "FitGain":
      return "Fits better";
    case "FitLoss":
      return "Fits worse";
    case "Reclassification":
      return "Heard differently";
    case "Resegmentation":
      return "Boundary moved";
    case "Recontextualization":
      return "New context";
    case "Recovery":
      return "Back in the running";
    case "Boundary":
      return "Ends";
    case "Closure":
      return "Ruled out";
  }
}

/** How a reading stands, in a word or two: set aside or ruled out, or else how likely it is, from 0 to 1. */
export function likelihoodWord(standing: Standing, likelihood: number): string {
  if (standing === "RuledOut") return "Ruled out";
  if (standing === "SetAside") return "Set aside";
  if (likelihood >= 0.7) return "Likely";
  if (likelihood >= 0.4) return "Plausible";
  return "Doubtful";
}
