/**
 * Resolves a Roman numeral as RomanText writes it, such as "V7/iv", "bII6", or "viiø42", to the chord it names in a key,
 * so that an expert's label can be compared with what the analysis hears by its notes rather than by its spelling.
 */
import { transposed } from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import type { Key } from "#state/harmonicAnalysis/patterns/key.ts";
import type { Spelling } from "#state/score/notation.ts";

/** The quality of a chord's triad, or the kind of augmented sixth chord, which is not built on a triad. */
export type TriadQuality =
  | "Major"
  | "Minor"
  | "Diminished"
  | "Augmented"
  | "ItalianSixth"
  | "FrenchSixth"
  | "GermanSixth";

/**
 * A chord a numeral names. `inversion` is the chord member in the bass, from 0 for the root.
 * `hasSeventh` and `inversion` are absent where the numeral's figure does not settle them, as with suspension figures such as "754".
 * An augmented sixth chord's root is its bass, the lowered sixth degree.
 */
export type ExpertChord = Readonly<{
  root: Spelling;
  quality: TriadQuality;
  hasSeventh: boolean | undefined;
  inversion: number | undefined;
}>;

const NUMERAL =
  /^([b#]?)(Cad|It|Fr|Ger|VII|VI|V|IV|III|II|I|vii|vi|v|iv|iii|ii|i)([o+ø]?)([#b\d]*)(?:\[[^\]]*\])*$/;
const ROMAN = "[b#]?(?:VII|VI|V|IV|III|II|I|vii|vi|v|iv|iii|ii|i)[o+ø]?";
const DEGREES = ["i", "ii", "iii", "iv", "v", "vi", "vii"];
const MAJOR_SCALE = [0, 2, 4, 5, 7, 9, 11];
const NATURAL_MINOR_SCALE = [0, 2, 3, 5, 7, 8, 10];

/** What each figure says of the chord: whether it has a seventh, and which member is in the bass. */
const FIGURES: Readonly<Record<string, readonly [boolean, number]>> = {
  ...figures(["", "5", "3", "53", "b3"], false, 0),
  ...figures(["6", "63"], false, 1),
  ...figures(["64"], false, 2),
  ...figures(["7", "b7", "75", "753", "9", "b9"], true, 0),
  ...figures(["65", "6b5", "653"], true, 1),
  ...figures(["43", "643", "64b3", "4b3"], true, 2),
  ...figures(["42", "2", "642", "6b42"], true, 3),
};

const AUGMENTED_SIXTHS = {
  It: { quality: "ItalianSixth", figures: ["", "6"] },
  Fr: { quality: "FrenchSixth", figures: ["", "43", "6", "7"] },
  Ger: { quality: "GermanSixth", figures: ["", "65", "6", "7"] },
} as const;

/**
 * The chord the numeral names in the key, or undefined where the numeral cannot be read.
 * A numeral after a slash names the key the numeral before it is read in, as V7 in "V7/iv" is read in the key of iv.
 * The cadential six-four, "Cad64", is read as the tonic triad in second inversion, the notes it names.
 */
export function chordOfNumeral(
  numeral: string,
  key: Key,
): ExpertChord | undefined {
  const [own = "", ...targets] = normalized(numeral).split("/");
  let local: Key | undefined = key;
  for (const target of [...targets].reverse()) {
    const chord: ExpertChord | undefined = local && chordInKey(target, local);
    local = chord && keyOnChord(chord);
  }
  return local && chordInKey(own, local);
}

function chordInKey(numeral: string, key: Key): ExpertChord | undefined {
  const [, accidental = "", roman = "", symbol = "", figure = ""] =
    NUMERAL.exec(numeral) ?? [];
  if (roman === "") return undefined;
  if (roman === "Cad") return figure === "64" ? tonicSixFourOf(key) : undefined;
  if (roman === "It" || roman === "Fr" || roman === "Ger")
    return augmentedSixthOf(AUGMENTED_SIXTHS[roman], figure, key);
  const degree = DEGREES.indexOf(roman.toLowerCase());
  const isLower = roman === roman.toLowerCase();
  const [hasSeventh, inversion] = FIGURES[figure] ?? [];
  return {
    root: transposed(
      key.tonic,
      degree,
      semitonesOf(degree, key, { accidental, isLower }),
    ),
    quality: qualityOf(symbol, isLower),
    hasSeventh,
    inversion,
  };
}

/**
 * Semitones from the tonic to the degree's root, from 0 for the first degree.
 * In minor, a lowercase sixth or seventh degree is raised and an uppercase one is not.
 * A flat or sharp in front of the sixth or seventh degree in minor picks the ordinary or the raised degree,
 * so that "bVI" is the ordinary sixth degree and "#viio" is built on the leading tone, as music21 reads RomanText.
 * Elsewhere it alters the degree of the major scale.
 */
function semitonesOf(
  degree: number,
  key: Key,
  numeral: Readonly<{ accidental: string; isLower: boolean }>,
): number {
  const major = MAJOR_SCALE[degree] ?? 0;
  if (numeral.accidental === "#" && key.mode === "Minor" && degree >= 5)
    return major;
  if (numeral.accidental !== "")
    return major + (numeral.accidental === "#" ? 1 : -1);
  if (key.mode === "Major" || (degree >= 5 && numeral.isLower)) return major;
  return NATURAL_MINOR_SCALE[degree] ?? 0;
}

function qualityOf(symbol: string, isLower: boolean): TriadQuality {
  if (symbol === "o" || symbol === "ø") return "Diminished";
  if (symbol === "+") return "Augmented";
  return isLower ? "Minor" : "Major";
}

function augmentedSixthOf(
  kind: Readonly<{ quality: TriadQuality; figures: readonly string[] }>,
  figure: string,
  key: Key,
): ExpertChord {
  return {
    root: transposed(key.tonic, 5, 8),
    quality: kind.quality,
    hasSeventh: false,
    inversion: kind.figures.includes(figure) ? 0 : undefined,
  };
}

/**
 * The numeral in the spelling this module reads, from the other spellings found in the corpus:
 * "ii/o7" for "iiø7", figures written with slashes as in "V6/5", "-VI" for "bVI", "IVM7" or "IVmaj7" for "IV7", and "N6" for "bII6".
 */
function normalized(numeral: string): string {
  return numeral
    .replaceAll("/o", "ø")
    .replace(/(\d)\/(?=[#b]?\d)/g, "$1")
    .replace(/(\d)\/(?=[#b]?\d)/g, "$1")
    .split("/")
    .map((part) =>
      part
        .replace(/^-/, "b")
        .replace(new RegExp(`^(${ROMAN})(?:maj|M)`), "$1")
        .replace(/^N(?=[\d[]|$)/, "bII"),
    )
    .join("/");
}

function tonicSixFourOf(key: Key): ExpertChord {
  return {
    root: key.tonic,
    quality: key.mode,
    hasSeventh: false,
    inversion: 2,
  };
}

function keyOnChord(chord: ExpertChord): Key {
  const isMajor = chord.quality === "Major" || chord.quality === "Augmented";
  return { tonic: chord.root, mode: isMajor ? "Major" : "Minor" };
}

function figures(
  written: readonly string[],
  hasSeventh: boolean,
  inversion: number,
) {
  return Object.fromEntries(
    written.map((each) => [each, [hasSeventh, inversion] as const]),
  );
}
