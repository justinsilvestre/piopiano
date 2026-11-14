/** Roman numerals: a chord's role in a key, either as a chord of the key's scale or as the dominant or leading-tone chord of one. */
import {
  letterIndexOf,
  modulo,
  pitchClassOf,
  transposed,
} from "#state/harmonicAnalysis/observations/pitch.ts";
import {
  type Chord,
  isSeventhChord,
  type Quality,
} from "#state/harmonicAnalysis/patterns/chord.ts";
import {
  isDiatonic,
  isInScale,
  type Key,
} from "#state/harmonicAnalysis/patterns/key.ts";
import {
  burstein,
  kostka,
  type Pattern,
} from "#state/harmonicAnalysis/patterns/pattern.ts";

export const diatonicChord: Pattern = {
  id: "diatonic-chord",
  name: "Diatonic chord",
  layer: "Function",
  definition:
    "A chord built only from the notes of the key's scale, named by a Roman numeral for the scale degree of its root: upper case for major, lower case for minor, with ° for diminished and + for augmented.",
  citation: kostka(54),
  presupposes: ["key-major", "triad-Major"],
};

export const secondaryDominant: Pattern = {
  id: "secondary-dominant",
  name: "Secondary dominant",
  layer: "Function",
  definition:
    "A major triad or major-minor seventh chord that acts as the dominant of a major or minor triad of the key other than the tonic, written V/x or V⁷/x.",
  citation: kostka(256),
  variants: [
    {
      text: "Burstein calls it an applied dominant: a chord with a chromatic note that acts as the dominant of a harmony other than I. Any major or minor triad of the key can be its goal.",
      citation: burstein(342),
    },
  ],
  presupposes: ["diatonic-chord"],
};

export const tonicization: Pattern = {
  id: "tonicization",
  name: "Tonicization",
  layer: "Key",
  definition:
    "A momentary change of key: a major or minor triad other than the tonic is treated for a moment as though it were the tonic, by being preceded by its applied dominant or leading-tone chord, without a cadence in the new key.",
  citation: burstein(341),
  presupposes: ["secondary-dominant"],
};

export const secondaryLeadingToneChord: Pattern = {
  id: "secondary-leading-tone",
  name: "Secondary leading-tone chord",
  layer: "Function",
  definition:
    "A diminished triad, or a half-diminished or diminished seventh chord, whose root lies a half step below the root of a major or minor triad of the key other than the tonic, and which leads to it as vii° leads to I. Written vii°/x.",
  citation: kostka(273),
  variants: [
    {
      text: "Burstein calls it an applied leading-tone chord, whose root lies a minor second below the root of its goal; viiø⁷ usually leads to a major triad.",
      citation: burstein(363),
    },
  ],
  presupposes: ["diatonic-chord"],
};

/** The conditions of a Roman numeral's definition, as the analysis checks them. */
export const numeralConditions = {
  tonicizing:
    "An applied dominant or leading-tone chord of a major or minor triad of the key sounds.",
  tonicized: "The triad it leads to follows it.",
  diatonic:
    "The chord's notes belong to the key's scale, and the scale degree of its root gives the numeral.",
  applied:
    "The chord is the dominant or leading-tone chord of a major or minor triad of the key other than the tonic.",
} as const;

export type Numeral = Readonly<{
  kind: "Diatonic" | "Applied";
  /** The scale degree of the chord's root, from 1. For an applied chord, the degree of the chord it leads to. */
  degree: number;
  /** The numeral as written, such as "V⁷", "ii⁶", or "viiø⁷/V". */
  text: string;
}>;

const NUMERALS = ["I", "II", "III", "IV", "V", "VI", "VII"];

/** The chord's Roman numeral in the key, with the inversion given by the member in the bass (0 for the root). */
export function numeralOf(
  chord: Chord,
  key: Key,
  bassMember: number,
): Numeral | undefined {
  if (isDiatonic(chord, key))
    return {
      kind: "Diatonic",
      degree: degreeOf(chord, key),
      text: written(chord, key, bassMember),
    };
  const target = appliedTarget(chord, key);
  if (target === undefined) return undefined;
  const local = {
    tonic: target.root,
    mode: target.quality === "Major" ? "Major" : "Minor",
  } as const;
  return {
    kind: "Applied",
    degree: degreeOf(target, key),
    text: `${written(chord, local, bassMember)}/${written(target, key, 0)}`,
  };
}

/** Whether the numeral is the dominant or leading-tone chord of the key itself. */
export function isDominantOfKey(numeral: Numeral): boolean {
  return (
    numeral.kind === "Diatonic" &&
    (numeral.degree === 5 || numeral.degree === 7)
  );
}

export function isTonic(numeral: Numeral): boolean {
  return numeral.kind === "Diatonic" && numeral.degree === 1;
}

/**
 * Whether the chord could be the key's tonic triad or its dominant: V or V⁷, or vii° with or without its seventh.
 * Kostka groups vii° with V as dominant harmony, as in the definition of the authentic cadence.
 */
export function isTonicOrDominant(chord: Chord, key: Key): boolean {
  const numeral = numeralOf(chord, key, 0);
  if (numeral?.kind !== "Diatonic") return false;
  switch (numeral.degree) {
    case 1:
      return chord.quality === key.mode;
    case 5:
      return ["Major", "DominantSeventh"].includes(chord.quality);
    case 7:
      return [
        "Diminished",
        "HalfDiminishedSeventh",
        "DiminishedSeventh",
      ].includes(chord.quality);
    default:
      return false;
  }
}

/** The diatonic triad an applied chord leads to: a fifth below a dominant-type chord, a half step above a leading-tone chord. */
function appliedTarget(chord: Chord, key: Key): Chord | undefined {
  const isDominantType =
    chord.quality === "Major" || chord.quality === "DominantSeventh";
  const isLeadingToneType = [
    "Diminished",
    "HalfDiminishedSeventh",
    "DiminishedSeventh",
  ].includes(chord.quality);
  const targetRoot = isDominantType
    ? transposed(chord.root, 3, 5)
    : isLeadingToneType
      ? transposed(chord.root, 1, 1)
      : undefined;
  if (targetRoot === undefined || !isInScale(key, pitchClassOf(targetRoot)))
    return undefined;
  const target = [
    { root: targetRoot, quality: "Major" as const },
    { root: targetRoot, quality: "Minor" as const },
  ].find((triad) => isDiatonic(triad, key));
  return target === undefined || degreeOf(target, key) === 1
    ? undefined
    : target;
}

function degreeOf(chord: Chord, key: Key): number {
  return modulo(letterIndexOf(chord.root) - letterIndexOf(key.tonic), 7) + 1;
}

function written(chord: Chord, key: Key, bassMember: number): string {
  const numeral = NUMERALS[degreeOf(chord, key) - 1] ?? "?";
  const cased = isUpperCase(chord.quality) ? numeral : numeral.toLowerCase();
  return `${cased}${qualitySign(chord.quality)}${figureOf(isSeventhChord(chord), bassMember)}`;
}

function isUpperCase(quality: Quality): boolean {
  return ["Major", "Augmented", "MajorSeventh", "DominantSeventh"].includes(
    quality,
  );
}

function qualitySign(quality: Quality): string {
  switch (quality) {
    case "Diminished":
    case "DiminishedSeventh":
      return "°";
    case "HalfDiminishedSeventh":
      return "ø";
    case "Augmented":
      return "+";
    case "MajorSeventh":
      return "M";
    default:
      return "";
  }
}

/** The inversion figure: none or ⁶ or ⁶₄ for a triad, ⁷ or ⁶₅ or ⁴₃ or ⁴₂ for a seventh chord. */
function figureOf(isSeventh: boolean, bassMember: number): string {
  const figures = isSeventh ? ["⁷", "⁶₅", "⁴₃", "⁴₂"] : ["", "⁶", "⁶₄"];
  return figures[bassMember] ?? "";
}
