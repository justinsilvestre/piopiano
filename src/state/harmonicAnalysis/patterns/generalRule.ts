/**
 * General rules: statements from a source about how patterns tend to behave, kept in words and never turned into weights.
 * They hold what a source qualifies with "usually", "often", or "tends to", which is not part of any definition.
 */
import type { Citation } from "#state/harmonicAnalysis/patterns/pattern.ts";

/**
 * What a rule is about: how common something is, what tends to follow what, what tends to occur together
 * (doubling and voice leading among it), where something tends to fall in the measure or phrase, or which styles it belongs to.
 */
export type RuleKind =
  | "Frequency"
  | "Succession"
  | "CoOccurrence"
  | "Placement"
  | "Style";

/**
 * How strongly a source words a rule about what follows what, in three steps:
 * "almost always" or "must", then "usually" or "tends to", then "often".
 */
export type Strength = "AlmostAlways" | "Usually" | "Often";

export type GeneralRule = Readonly<{
  id: string;
  /** The rule restated in plain words, never quoted. */
  statement: string;
  citation: Citation;
  /** The ids of the catalog patterns the rule is about. */
  patternIds: readonly string[];
  kind: RuleKind;
  /** For a rule about what follows what, how strongly its source words it, where the source says. */
  strength?: Strength;
}>;
