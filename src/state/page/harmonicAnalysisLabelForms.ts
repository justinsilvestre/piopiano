/** The shorter forms of a reading's label, for bars too narrow to hold the whole label. */
import type { Hypothesis } from "#state/harmonicAnalysis/analysis.ts";
import { labelShown } from "#state/harmonicAnalysis/wording.ts";

/**
 * The forms of the reading's label, from the whole label down to the shortest: a cadence's name abbreviated as the textbook abbreviates it,
 * the label without the key it names at its end or without what it adds in parentheses, and the reading's own short label.
 */
export function labelFormsOf(hypothesis: Hypothesis): readonly string[] {
  const label = labelShown(hypothesis);
  const abbreviated = withCadenceAbbreviated(label);
  const forms = [
    label,
    abbreviated,
    abbreviated.replace(KEY_AT_END, ""),
    label.replace(PARENTHESES_AT_END, ""),
    hypothesis.shortLabel ?? label,
  ];
  return [...new Set(forms)];
}

/**
 * The abbreviations Kostka, Payne & Almén give the cadences, Tonal Harmony (2023), pp. 145–148:
 * PAC, IAC and its kinds (p. 146), DC and HC (p. 147), and the Phrygian HC and PC (p. 148).
 */
const CADENCE_ABBREVIATIONS: readonly (readonly [string, string])[] = [
  ["Perfect authentic cadence", "PAC"],
  ["Inverted imperfect authentic cadence", "Inverted IAC"],
  ["Leading-tone imperfect authentic cadence", "Leading-tone IAC"],
  ["Imperfect authentic cadence", "IAC"],
  ["Deceptive cadence", "DC"],
  ["Half cadence", "HC"],
  ["Phrygian cadence", "Phrygian HC"],
  ["Plagal cadence", "PC"],
];

const KEY_AT_END = / in [A-G][♯♭𝄪𝄫]* (major|minor)$/u;
const PARENTHESES_AT_END = / \([^)]*\)$/;

function withCadenceAbbreviated(label: string): string {
  const found = CADENCE_ABBREVIATIONS.find(
    ([name]) => label === name || label.startsWith(`${name} in `),
  );
  return found === undefined
    ? label
    : `${found[1]}${label.slice(found[0].length)}`;
}
