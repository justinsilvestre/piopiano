/** The words the analysis screen uses for layers, readings, kinds of revision, and how likely a reading is. */
import type {
  Hypothesis,
  Layer,
  RevisionKind,
  Standing,
} from "#state/harmonicAnalysis/analysis.ts";
import type { Rank } from "#state/harmonicAnalysis/beliefRank.ts";
import type { Outcome } from "#state/harmonicAnalysis/hearing.ts";
import type { Strength } from "#state/harmonicAnalysis/patterns/generalRule.ts";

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
    case "Group":
      return "Groups";
    case "Phrase":
      return "Phrases";
  }
}

/**
 * The label drawn for a reading. A dominant minor ninth chord is written as a dominant seventh chord with a lowered ninth, as in "F7♭9",
 * since the analysis's own symbol for it, as in "F♭9", reads as a ninth chord on a flat root.
 */
export function labelShown(hypothesis: Hypothesis): string {
  const { label, pattern } = hypothesis;
  return pattern?.id === MINOR_NINTH_ID
    ? label.replace(MINOR_NINTH_SYMBOL, "$17♭9")
    : label;
}

const MINOR_NINTH_ID = "ninth-DominantMinorNinth";
/** The root's letter and accidentals, then the flat of the ninth. The root takes as few accidentals as leave "♭9" after it. */
const MINOR_NINTH_SYMBOL = /^([A-G][♯♭𝄪𝄫]*?)♭9/u;

/**
 * A reading's name where there is room for words. A bar of the notes row is one note wide, so its label abbreviates the note's role;
 * the name spells the role out and gives the abbreviation after it, as in "Passing tone (P)". Any other reading's name is its label.
 */
export function readingName(hypothesis: Hypothesis): string {
  const { layer, pattern } = hypothesis;
  const label = labelShown(hypothesis);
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
  SetAside: "Set aside",
} satisfies Record<Rank, string>;

/** Whether a note made a reading likelier, less likely, or left it as likely as it was, to the nearest hundredth. */
export type LikelihoodTrend = "Rose" | "Fell" | "Stayed";

export function likelihoodTrend(
  likelihood: number,
  before: number,
): LikelihoodTrend {
  const change = outOf100(likelihood) - outOf100(before);
  if (change > 0) return "Rose";
  return change < 0 ? "Fell" : "Stayed";
}

/** How likely a reading is, out of 100, and, given how likely it was before the current note, how the note changed that. */
export function likelihoodChangeText(
  likelihood: number,
  before?: number,
): string {
  const now = outOf100(likelihood);
  if (before === undefined) return `Likelihood ${now} out of 100`;
  switch (likelihoodTrend(likelihood, before)) {
    case "Rose":
      return `Likelihood ${now} out of 100, up from ${outOf100(before)} before this note`;
    case "Fell":
      return `Likelihood ${now} out of 100, down from ${outOf100(before)} before this note`;
    case "Stayed":
      return `Likelihood ${now} out of 100, unchanged by this note`;
  }
}

function outOf100(likelihood: number): number {
  return Math.round(likelihood * 100);
}

/** What the music has done with something expected, in a few words. */
export function outcomeWords(outcome: Outcome): string {
  switch (outcome) {
    case "Open":
      return "still waiting";
    case "Met":
      return "met";
    case "GoneAgainst":
      return "the music went another way";
    case "Released":
      return "the music went another way, as the rule allows";
    case "Lapsed":
      return "left unanswered";
  }
}

/** How strongly a source words a rule, or that a condition is part of a definition. */
export function strengthWords(strength: Strength | undefined): string {
  switch (strength) {
    case "AlmostAlways":
      return "Almost always";
    case "Usually":
      return "Usually";
    case "Often":
      return "Often";
    case undefined:
      return "By definition";
  }
}

/** The badge of an answer to something expected. */
export function answerName(outcome: Outcome): string {
  if (outcome === "Lapsed") return "Left unanswered";
  return outcome === "Met" ? "Resolved" : "Went another way";
}

/** What became of a weaker expectation of a note whose stronger expectation the same answer settled, as "A weaker expectation, C to B, was not followed." */
export function weakerAnswerText(label: string, outcome: Outcome): string {
  const what =
    outcome === "Met"
      ? "was met"
      : outcome === "Lapsed"
        ? "was left unanswered"
        : "was not followed";
  return `A weaker expectation, ${label}, ${what}.`;
}
