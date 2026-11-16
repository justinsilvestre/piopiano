/** The words the analysis screen uses for layers, readings, kinds of revision, and how likely a reading is. */
import type {
  Hypothesis,
  Layer,
  RevisionKind,
  Standing,
} from "#state/harmonicAnalysis/analysis.ts";
import type { Rank } from "#state/harmonicAnalysis/beliefRank.ts";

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

/**
 * A reading's name where there is room for words. A bar of the notes row is one note wide, so its label abbreviates the note's role;
 * the name spells the role out and gives the abbreviation after it, as in "Passing tone (P)". Any other reading's name is its label.
 */
export function readingName(hypothesis: Hypothesis): string {
  const { layer, label, pattern } = hypothesis;
  const role =
    layer === "Melody" ? (pattern?.name ?? NOTE_ROLES[label]) : label;
  return role === undefined || role === label ? label : `${role} (${label})`;
}

/** What the abbreviations of the notes row stand for, for a reading whose analysis names no pattern. */
const NOTE_ROLES: Readonly<Record<string, string>> = {
  P: "Passing tone",
  N: "Neighbor tone",
  IN: "Incomplete neighbor tone",
  App: "Appoggiatura",
  ET: "Escape tone",
  Ant: "Anticipation",
  Sus: "Suspension",
  Ret: "Retardation",
  Ped: "Pedal point",
  NG: "Neighbor group",
  "Cad. ⁶₄": "Cadential six-four",
};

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

/** How a reading stands, in a word or two: set aside or ruled out, or else how likely it is next to the other readings. */
export function likelihoodWord(standing: Standing, rank: Rank): string {
  if (standing === "RuledOut") return "Ruled out";
  if (standing === "SetAside") return "Set aside";
  return RANK_WORDS[rank];
}

const RANK_WORDS = {
  MostLikely: "Most likely",
  Close: "Nearly as likely",
  Behind: "Less likely",
  FarBehind: "Far less likely",
} satisfies Record<Rank, string>;
