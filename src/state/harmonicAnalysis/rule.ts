/** The analytical principles that evidence can come from. Each is a preference that other evidence can outweigh, never a strict rule. */
export type Rule =
  | "KeySignature"
  | "MetricAccent"
  | "TriadOutlined"
  | "BassSupport"
  | "BassMotion"
  | "StepwiseMotion"
  | "NeighborMotion"
  | "ScaleMembership"
  | "RecurringPattern"
  | "LeadingTone"
  | "DominantToTonic"
  | "Cadence"
  | "MelodicPause"
  | "Continuity"
  | "UnexplainedNotes"
  | "ChordInKey"
  | "Modulation"
  | "PhraseLength"
  | "Dependency";

export function name(rule: Rule): string {
  switch (rule) {
    case "KeySignature":
      return "Key signature";
    case "MetricAccent":
      return "Metric accent";
    case "TriadOutlined":
      return "Chord spread over several notes";
    case "BassSupport":
      return "Bass note";
    case "BassMotion":
      return "Bass movement";
    case "StepwiseMotion":
      return "Movement by step";
    case "NeighborMotion":
      return "Leaving a note and returning";
    case "ScaleMembership":
      return "Notes of the scale";
    case "RecurringPattern":
      return "Repetition";
    case "LeadingTone":
      return "Leading tone";
    case "DominantToTonic":
      return "Dominant to tonic";
    case "Cadence":
      return "Cadence";
    case "MelodicPause":
      return "Pause in the melody";
    case "Continuity":
      return "Continuity";
    case "UnexplainedNotes":
      return "Notes left unexplained";
    case "ChordInKey":
      return "Chord of the key";
    case "Modulation":
      return "Change of key";
    case "PhraseLength":
      return "Length of the phrase";
    case "Dependency":
      return "Follows from another reading";
  }
}
