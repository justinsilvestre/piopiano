/**
 * Finds which ideas an expert's label is an instance of, from its Roman numeral and key: an applied dominant or leading-tone chord,
 * the Neapolitan, an augmented sixth chord, a chord of mode mixture in a major key, the cadential six-four, and a change of key.
 *
 * Mode mixture follows Kostka, Payne, and Almén, Tonal Harmony (2023), chapter 21: in a major key, the chords borrowed from
 * the parallel minor are those built with its lowered sixth degree (the diminished triad and half-diminished seventh on the supertonic,
 * the minor subdominant, and the diminished seventh on the leading tone; p. 358), and, less often, those built with its lowered third
 * or seventh degree (the minor tonic, the major triads on the lowered sixth, third, and seventh degrees, and the minor subdominant seventh; p. 361).
 */
import type { Key } from "#state/harmonicAnalysis/patterns/key.ts";
import { isSameKey } from "../readings/same-reading.ts";
import { chordOfNumeral, type ExpertChord } from "./chord-of-numeral.ts";
import type { ExpertLabel } from "./read-roman-text.ts";

export type Idea =
  | "Applied"
  | "Neapolitan"
  | "AugmentedSixth"
  | "Mixture"
  | "CadentialSixFour"
  | "KeyChange";

/** The labels of the same expert just before and just after, which the cadential six-four and the change of key are found from. */
export type Neighbours = Readonly<{
  previous: ExpertLabel | undefined;
  next: ExpertLabel | undefined;
}>;

const NUMERAL =
  /^([b#]?)(Cad|It|Fr|Ger|N|VII|VI|V|IV|III|II|I|vii|vi|v|iv|iii|ii|i)([o+ø]?)([#b\d]*)/;
const SEVENTH_FIGURES = ["7", "65", "43", "42", "2"];

export function ideasOf(
  label: ExpertLabel,
  { previous, next }: Neighbours,
): readonly Idea[] {
  const chordIdea = chordIdeaOf(label, next);
  const isKeyChange =
    previous !== undefined && !isSameKey(previous.key, label.key);
  return [
    ...(chordIdea === undefined ? [] : [chordIdea]),
    ...(isKeyChange ? (["KeyChange"] as const) : []),
  ];
}

function chordIdeaOf(
  label: ExpertLabel,
  next: ExpertLabel | undefined,
): Idea | undefined {
  const [base = "", ...applied] = withoutBrackets(
    withoutFigureSlashes(label.numeral),
  ).split("/");
  const [, accidental = "", roman = "", quality = "", figure = ""] =
    NUMERAL.exec(base) ?? [];
  if (["It", "Fr", "Ger"].includes(roman)) return "AugmentedSixth";
  if (applied.length > 0)
    return roman === "V" || roman === "vii" ? "Applied" : undefined;
  if (roman === "N" || (accidental === "b" && roman === "II"))
    return "Neapolitan";
  if (isCadentialSixFour(label, roman, figure, next)) return "CadentialSixFour";
  const parts = { accidental, roman, quality, figure };
  return label.key.mode === "Major" && isBorrowed(parts)
    ? "Mixture"
    : undefined;
}

function isCadentialSixFour(
  label: ExpertLabel,
  roman: string,
  figure: string,
  next: ExpertLabel | undefined,
): boolean {
  if (roman === "Cad") return true;
  if ((roman !== "I" && roman !== "i") || figure !== "64") return false;
  const dominant = next?.chord;
  return (
    dominant !== undefined &&
    next !== undefined &&
    isSameKey(next.key, label.key) &&
    dominant.quality === "Major" &&
    /^V(?!I)/.test(withoutBrackets(next.numeral))
  );
}

/** Whether the numeral names one of the chords Kostka, Payne, and Almén list as borrowed into major (pp. 358, 361). */
function isBorrowed({
  accidental,
  roman,
  quality,
  figure,
}: Readonly<{
  accidental: string;
  roman: string;
  quality: string;
  figure: string;
}>) {
  const isSeventh = SEVENTH_FIGURES.includes(figure);
  if (accidental === "b") return ["VI", "III", "VII"].includes(roman);
  if (accidental !== "") return false;
  if (roman === "vii") return quality === "o" && isSeventh;
  if (roman === "ii") return quality === "ø" || (quality === "o" && !isSeventh);
  return (roman === "iv" || roman === "i") && quality === "";
}

/** The chord the label names, reading a Neapolitan written as N as the major triad on the lowered second degree. */
export function expertChordOf(label: ExpertLabel): ExpertChord | undefined {
  return (
    label.chord ??
    chordOfNumeral(
      withoutBrackets(label.numeral).replace(/^N/, "bII"),
      label.key,
    )
  );
}

/** The key an applied chord points to: the key of the chord named after the slash, major or minor as that chord is. */
export function appliedKeyOf(label: ExpertLabel): Key | undefined {
  const numeral = withoutFigureSlashes(label.numeral);
  const slash = numeral.indexOf("/");
  if (slash < 0) return undefined;
  const target = chordOfNumeral(numeral.slice(slash + 1), label.key);
  if (target === undefined) return undefined;
  return {
    tonic: target.root,
    mode: target.quality === "Minor" ? "Minor" : "Major",
  };
}

/**
 * The numeral with the slashes RomanText also writes inside a figure, as in V4/3 for V⁴₃ and vii/o7 for viiø⁷, written without them,
 * so that a slash is left only before the chord an applied chord points to.
 */
export const withoutFigureSlashes = (numeral: string) =>
  numeral.replace(/(\d)\/(\d)/g, "$1$2").replace(/\/o/g, "ø");

const withoutBrackets = (numeral: string) => numeral.replace(/\[[^\]]*\]/g, "");
