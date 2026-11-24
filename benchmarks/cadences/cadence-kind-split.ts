/**
 * Splits the engine's cadences into finer kinds, to tell the kinds that Caplin's definition of a cadence leaves out from the rest.
 * DCML's annotators label cadences by Caplin's definitions, so where DCML is the only expert who says where cadences are,
 * a cadence of one of these kinds that no expert gives may be a difference of convention rather than a cadence no reading supports.
 *
 * Caplin, *Cadence: A Study of Closure in Tonal Music* (2024):
 * - a plagal progression cannot confirm a key, so the plagal cadence is not a classical cadence (p. 24);
 * - an inverted dominant or tonic, or a leading-tone chord standing for the dominant, makes a progression prolongational,
 *   not cadential (pp. 142–143);
 * - a half cadence needs a root-position dominant triad, with no seventh (p. 102); a dominant seventh there makes a dominant arrival (p. 187);
 * - a V–I after a perfect authentic cadence, prolonging its tonic, is a codetta, postcadential rather than cadential (pp. 38–39).
 */
import type {
  CadenceHypothesis,
  ChordHypothesis,
  Hypothesis,
  NumeralHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { familyOf } from "#state/harmonicAnalysis/patterns/chord.ts";
import { type Key, keyId } from "#state/harmonicAnalysis/patterns/key.ts";
import type { CadenceKind } from "../references/cadence-labels.ts";

export type FineCadenceKind =
  | "PAC"
  | "Codetta"
  | "RootIAC"
  | "InvertedIAC"
  | "LeadingToneIAC"
  | "Plagal"
  | "HalfOnTriad"
  | "HalfOnSeventh"
  | "HalfOnInverted"
  | "Deceptive"
  | "Evaded";

/** Every finer kind, in the order the reports list them. */
export const FINE_CADENCE_KINDS: readonly FineCadenceKind[] = [
  "PAC",
  "Codetta",
  "RootIAC",
  "InvertedIAC",
  "LeadingToneIAC",
  "Plagal",
  "HalfOnTriad",
  "HalfOnSeventh",
  "HalfOnInverted",
  "Deceptive",
  "Evaded",
];

/** The finer kinds that Caplin's definition of a cadence leaves out (pp. 24, 38–39, 102, 142–143, 187). */
export const KINDS_CAPLIN_LEAVES_OUT: ReadonlySet<FineCadenceKind> = new Set([
  "Codetta",
  "InvertedIAC",
  "LeadingToneIAC",
  "Plagal",
  "HalfOnSeventh",
  "HalfOnInverted",
]);

/** The expert's cadence that comes last before the engine's. */
export type CadenceBefore = Readonly<{ kind: CadenceKind; key: Key }>;

/**
 * The finer kind of the engine's cadence, reading its chords from the hypotheses of the snapshot it is shown in.
 * An authentic cadence in root position counts as a codetta where the expert's last cadence before it is a perfect authentic cadence in the same key.
 */
export function fineKindOf(
  cadence: CadenceHypothesis,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  before: CadenceBefore | undefined,
): FineCadenceKind {
  switch (cadence.cadence) {
    case "Plagal":
      return "Plagal";
    case "Deceptive":
      return "Deceptive";
    case "Evaded":
      return "Evaded";
    case "Half":
    case "Phrygian":
      return halfKindOf(cadence, hypotheses);
    case "Authentic":
      return authenticKindOf(cadence, before);
  }
}

function authenticKindOf(
  cadence: CadenceHypothesis,
  before: CadenceBefore | undefined,
): FineCadenceKind {
  const pattern = cadence.pattern.id;
  if (pattern === "inverted-imperfect-authentic-cadence") return "InvertedIAC";
  if (pattern === "leading-tone-imperfect-authentic-cadence")
    return "LeadingToneIAC";
  const isAfterPac =
    before?.kind === "PAC" && keyId(before.key) === keyId(cadence.key);
  if (isAfterPac) return "Codetta";
  return pattern === "perfect-authentic-cadence" ? "PAC" : "RootIAC";
}

/** A half cadence by its goal: V in root position as a triad, V⁷, or V inverted. */
function halfKindOf(
  cadence: CadenceHypothesis,
  hypotheses: ReadonlyMap<string, Hypothesis>,
): FineCadenceKind {
  const goal = hypotheses.get(cadence.restsOn.at(-1) ?? "") as
    | NumeralHypothesis
    | undefined;
  const chord = hypotheses.get(goal?.chordId ?? "") as
    | ChordHypothesis
    | undefined;
  if (goal === undefined || chord === undefined) return "HalfOnTriad";
  if (goal.bassMember !== 0) return "HalfOnInverted";
  return familyOf(chord.chord) === "Triad" ? "HalfOnTriad" : "HalfOnSeventh";
}
