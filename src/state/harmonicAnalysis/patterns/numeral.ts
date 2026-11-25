/** Roman numerals: a chord's role in a key, either as a chord of the key's scale or as the dominant or leading-tone chord of one. */
import {
  letterIndexOf,
  modulo,
  pitchClassOf,
  transposed,
} from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import {
  type Chord,
  entryOf,
  type Family,
  familyOf,
  pitchClassesOf,
  type Quality,
} from "#state/harmonicAnalysis/patterns/chord.ts";
import { isDiatonic, type Key } from "#state/harmonicAnalysis/patterns/key.ts";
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
  Diatonic:
    "The chord's notes belong to the key's scale, and the scale degree of its root gives the numeral.",
  Applied:
    "The chord is the dominant or leading-tone chord of a major or minor triad of the key other than the tonic.",
  Borrowed: "The chord's notes belong to the scale of the parallel minor.",
  Neapolitan: "The chord is a major triad on the lowered second degree.",
  AugmentedSixth:
    "Its bass is the lowered sixth degree, with the raised fourth degree an augmented sixth above it.",
  Augmented: "The chord is I, IV, or V with its fifth raised.",
  tonicizing:
    "An applied dominant or leading-tone chord of a major or minor triad of the key sounds.",
  tonicized: "The triad it leads to follows it.",
} as const;

/**
 * How a chord belongs to the key: built from its scale, applied to one of its triads, borrowed from the parallel mode,
 * or one of the chromatic chords with names of their own.
 */
export type NumeralKind =
  | "Diatonic"
  | "Applied"
  | "Borrowed"
  | "Neapolitan"
  | "AugmentedSixth"
  | "Augmented";

export type Numeral = Readonly<{
  kind: NumeralKind;
  /**
   * The scale degree of the chord's root, from 1. For an applied chord, the degree of the chord it leads to;
   * for an augmented sixth chord, the degree of its bass, the sixth.
   */
  degree: number;
  /** The numeral as written, such as "V⁷", "ii⁶", or "viiø⁷/V". */
  text: string;
}>;

const NUMERALS = ["I", "II", "III", "IV", "V", "VI", "VII"];

/** Half steps from the tonic to the raised sixth degree of a minor key. */
const RAISED_SIXTH = 9;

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
  const chromatic = chromaticNumeralOf(chord, key, bassMember);
  if (chromatic !== undefined) return chromatic;
  const target = appliedTarget(chord, key);
  if (target === undefined) return borrowedNumeralOf(chord, key, bassMember);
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

/**
 * The Neapolitan, a major triad on the lowered second degree; an augmented sixth chord over the lowered sixth degree;
 * or I, IV, or V with its fifth raised to make an augmented triad.
 */
function chromaticNumeralOf(
  chord: Chord,
  key: Key,
  bassMember: number,
): Numeral | undefined {
  const degree = degreeOf(chord, key);
  const lowering = rootLoweringOf(chord, key);
  if (degree === 2 && lowering === 1 && chord.quality === "Major")
    return {
      kind: "Neapolitan",
      degree,
      text: `♭II${figureOf("Triad", bassMember)}`,
    };
  if (familyOf(chord) === "AugmentedSixth")
    return degree === 6 &&
      pitchClassOf(chord.root) === modulo(pitchClassOf(key.tonic) + 8, 12)
      ? { kind: "AugmentedSixth", degree, text: entryOf(chord.quality).symbol }
      : undefined;
  if (
    chord.quality === "Augmented" &&
    lowering === 0 &&
    [1, 4, 5].includes(degree)
  )
    return {
      kind: "Augmented",
      degree,
      text: `${NUMERALS[degree - 1]}⁺${figureOf("Triad", bassMember)}`,
    };
  return undefined;
}

/**
 * In a major key, a chord of the parallel minor's natural or harmonic form, written with ♭ where its root is lowered.
 * Borrowed chords bring the minor's lowered third, sixth or seventh degree into major (Kostka, Payne & Almén, pp. 357–361; Burstein & Straus, pp. 392, 395),
 * and the harmonies of a minor key follow its harmonic form (Kostka, Payne & Almén, p. 57). The minor's raised sixth degree is the major key's own sixth,
 * so a chord that joins it to a lowered degree, as E–G–B♭ in G major, is not one of minor's chords and is not named as borrowed.
 */
function borrowedNumeralOf(
  chord: Chord,
  key: Key,
  bassMember: number,
): Numeral | undefined {
  if (key.mode !== "Major") return undefined;
  const parallel = { tonic: key.tonic, mode: "Minor" } as const;
  const raisedSixth = modulo(pitchClassOf(key.tonic) + RAISED_SIXTH, 12);
  if (
    !isDiatonic(chord, parallel) ||
    pitchClassesOf(chord).includes(raisedSixth)
  )
    return undefined;
  const flat = rootLoweringOf(chord, key) === 1 ? "♭" : "";
  return {
    kind: "Borrowed",
    degree: degreeOf(chord, key),
    text: `${flat}${written(chord, key, bassMember)}`,
  };
}

/** How many half steps the chord's root lies below the same degree of the key's major scale. */
function rootLoweringOf(chord: Chord, key: Key): number {
  const steps = [0, 2, 4, 5, 7, 9, 11];
  const expected = modulo(
    pitchClassOf(key.tonic) + (steps[degreeOf(chord, key) - 1] ?? 0),
    12,
  );
  return modulo(expected - pitchClassOf(chord.root), 12);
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

/**
 * The quality of each triad of a key that an applied chord can lead to, by scale degree. They are the triads that
 * Kostka, Payne & Almén list as tonicized: ii, iii, IV, V, and vi in major, and III, iv, V, VI, and VII in minor (Examples 16-3 and 16-4, p. 257).
 */
const TONICIZED_QUALITIES: Readonly<
  Record<Key["mode"], Readonly<Partial<Record<number, "Major" | "Minor">>>>
> = {
  Major: { 2: "Minor", 3: "Minor", 4: "Major", 5: "Major", 6: "Minor" },
  Minor: { 3: "Major", 4: "Minor", 5: "Major", 6: "Major", 7: "Major" },
};

/** The triad of the key an applied chord leads to: a fifth below a dominant-type chord, a half step above a leading-tone chord. */
export function appliedTarget(chord: Chord, key: Key): Chord | undefined {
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
  if (targetRoot === undefined) return undefined;
  const degree =
    modulo(letterIndexOf(targetRoot) - letterIndexOf(key.tonic), 7) + 1;
  const quality = TONICIZED_QUALITIES[key.mode][degree];
  if (quality === undefined) return undefined;
  const target = { root: targetRoot, quality };
  return isDiatonic(target, key) ? target : undefined;
}

function degreeOf(chord: Chord, key: Key): number {
  return modulo(letterIndexOf(chord.root) - letterIndexOf(key.tonic), 7) + 1;
}

function written(chord: Chord, key: Key, bassMember: number): string {
  const numeral = NUMERALS[degreeOf(chord, key) - 1] ?? "?";
  const cased = isUpperCase(chord.quality) ? numeral : numeral.toLowerCase();
  return `${cased}${qualitySign(chord.quality)}${figureOf(familyOf(chord), bassMember)}`;
}

function isUpperCase(quality: Quality): boolean {
  return [
    "Major",
    "Augmented",
    "MajorSeventh",
    "DominantSeventh",
    "DominantNinth",
    "DominantMinorNinth",
  ].includes(quality);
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

/** The inversion figure: none or ⁶ or ⁶₄ for a triad, ⁷ or ⁶₅ or ⁴₃ or ⁴₂ for a seventh chord, and ⁹ for a ninth chord in root position. */
function figureOf(family: Family, bassMember: number): string {
  const figures =
    family === "Seventh"
      ? ["⁷", "⁶₅", "⁴₃", "⁴₂"]
      : family === "Ninth"
        ? ["⁹"]
        : ["", "⁶", "⁶₄"];
  return figures[bassMember] ?? "";
}
