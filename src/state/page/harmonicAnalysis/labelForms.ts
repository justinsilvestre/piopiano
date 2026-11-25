/** The shorter forms of a reading's label, for bars too narrow to hold the whole label. */
import type { Hypothesis } from "#state/harmonicAnalysis/analysis.ts";
import { labelShown } from "#state/harmonicAnalysis/wording.ts";

/**
 * The forms of the reading's label, from the widest to the narrowest: the whole label, a cadence's name abbreviated as the textbook abbreviates it,
 * the label without the key it names at its end or without what it adds in parentheses, a progression without its key and then without the word
 * after its chords, a sequence or a chain of chords by its kind alone, a change of key by the key it goes to, a chord without its bass,
 * a Roman numeral without the figures of its inversion, the reading's own short label,
 * and a group closing with a cadence by the cadence it closes with, then by that cadence's abbreviation.
 */
export function labelFormsOf(hypothesis: Hypothesis): readonly string[] {
  const label = labelShown(hypothesis);
  const abbreviated = withCadenceAbbreviated(label);
  const withoutKey = abbreviated.replace(KEY_AT_END, "");
  const plain = label.replace(PARENTHESES_AT_END, "");
  const chords = plain.replace(KEY_AT_START, "");
  const forms = [
    label,
    abbreviated,
    withoutKey,
    plain,
    chords,
    chords.replace(WORD_AFTER_CHORDS, ""),
    kindOf(withoutKey),
    hypothesis.layer === "Harmony" ? withoutBass(plain) : plain,
    hypothesis.layer === "Function" ? inRootPosition(chords) : chords,
    hypothesis.shortLabel ?? label,
    ...closingCadenceFormsOf(label),
  ];
  return [...new Set(forms)].sort(
    (first, second) => labelWidthOf(second) - labelWidthOf(first),
  );
}

/**
 * The width a label takes on a bar, in pixels, estimated from its characters: letters such as "i" and "l", punctuation and spaces
 * take about half the room of a lowercase letter, the small figures of a numeral a little more than that,
 * capitals a little more than a lowercase letter, and "m" and "w" more again.
 */
export function labelWidthOf(label: string): number {
  const shares = [...label].map(
    (character) =>
      CHARACTER_SHARES.find(([pattern]) => pattern.test(character))?.[1] ?? 1,
  );
  const characters = shares.reduce((sum, share) => sum + share, 0);
  return characters * CHARACTER_WIDTH + LABEL_MARGIN;
}

/** The width of a lowercase letter of a bar's label, and a margin beside the label, in pixels, measured from the labels the analysis screen draws. */
const CHARACTER_WIDTH = 6.8;
const LABEL_MARGIN = 2;
/** The share of a lowercase letter's width that other characters take. */
const CHARACTER_SHARES: readonly (readonly [RegExp, number])[] = [
  [/[iIl:.,/ °]/, 0.5],
  [/[⁰-₟¹²³]/u, 0.7],
  [/[mwMW]/, 1.4],
  [/[A-Z]/, 1.15],
];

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
/** The key a numeral or a progression of numerals begins with, as in "C: " or "Am: ". */
const KEY_AT_START = /^[A-G][♯♭𝄪𝄫]*m?: /u;
/** The word after a numeral or a progression of numerals that says what the chords do, as in "V⁷–vi deceptive", "IV⁶₄ pedal" or "I throughout". */
const WORD_AFTER_CHORDS =
  / (deceptive|passing|neighbor|pedal|pivot|throughout)$/;
/** The bass after a chord's name, as in "Emaj7/G♯". A succession of chords, written with a dash between them, keeps its basses. */
const BASS_AT_END = /^([^–]+)\/[A-G][♯♭𝄪𝄫]*$/u;

/** A sequence or a chain of chords named by its kind alone, as "Sequence" for "Descending-fifths sequence", a change of key by the key it goes to, as "→ C major", or the label as it is. */
function kindOf(label: string): string {
  if (/ sequence\b/.test(label)) return "Sequence";
  if (label.includes(" → ")) return label.replace(/^.* → /, "→ ");
  return label.startsWith("Mediant chain ") ? "Mediant chain" : label;
}

/** A group named for the cadence it closes with, as "to a half cadence" and "HC" for "Group closing with a half cadence". */
function closingCadenceFormsOf(label: string): readonly string[] {
  const cadence = GROUP_CLOSING.exec(label);
  if (cadence === null) return [];
  const [, article = "", kind = ""] = cadence;
  const abbreviated = withCadenceAbbreviated(
    kind.charAt(0).toUpperCase() + kind.slice(1),
  );
  return [
    `to ${article} ${kind}`,
    ...(abbreviated.toLowerCase() === kind ? [] : [abbreviated]),
  ];
}

const GROUP_CLOSING = /^Group closing with (an?) (.+)$/;

/**
 * A single Roman numeral written as its chord in root position, as "V⁷/IV" for "V⁴₃/IV" or "I" for "I⁶₄": a seventh chord keeps its seventh,
 * and a triad loses its figures, as a chord's name loses its bass. A numeral with a word after it, such as a pedal six-four, keeps its figures.
 */
function inRootPosition(label: string): string {
  if (!SINGLE_NUMERAL.test(label)) return label;
  return label.replace(SEVENTH_INVERTED, "$1⁷").replace(TRIAD_INVERTED, "$1");
}

const SINGLE_NUMERAL = /^[♭♯]?[ivIV]+[°øM+]?[⁰-⁹₀-₉¹²³]*(\/[♭♯]?[ivIV]+)?$/u;
/** The figures of a seventh chord in inversion after a numeral's letters and quality, as "⁶₅", "⁴₃", "⁴₂" or "²". */
const SEVENTH_INVERTED = /^([♭♯]?[ivIV]+[°øM+]?)(⁶₅|⁴₃|⁴₂|²)/u;
/** The figures of a triad in inversion after a numeral's letters and quality, as "⁶₄" or "⁶". */
const TRIAD_INVERTED = /^([♭♯]?[ivIV]+[°øM+]?)(⁶₄|⁶)/u;

function withoutBass(label: string): string {
  return label.replace(BASS_AT_END, "$1");
}

function withCadenceAbbreviated(label: string): string {
  const found = CADENCE_ABBREVIATIONS.find(
    ([name]) => label === name || label.startsWith(`${name} in `),
  );
  return found === undefined
    ? label
    : `${found[1]}${label.slice(found[0].length)}`;
}
