/**
 * How a key relates to the home key, the key a passage is first heard in.
 * Kostka, Payne & Almén name the relative, parallel, and enharmonically equivalent keys, and find the closely related keys
 * as the keys of the tonic, dominant, and subdominant and their relatives (Tonal Harmony, 2023, p. 300).
 * Burstein & Straus name the dominant key and, in a minor key, the dominant major (Concise Introduction to Tonal Harmony, 2014, pp. 368, 383).
 * Any other key is named by the Roman numeral of its tonic in the home key, as both books do (Kostka, p. 339; Burstein, p. 387).
 */
import {
  fifthsOf,
  letterIndexOf,
  modulo,
  pitchClassOf,
} from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import {
  type Key,
  type Mode,
  signatureFifthsOf,
} from "#state/harmonicAnalysis/patterns/key.ts";

export type KeyRelation =
  | "Home"
  | "Respelled"
  | "Parallel"
  | "Relative"
  | "Dominant"
  | "Subdominant"
  | "RelativeOfDominant"
  | "RelativeOfSubdominant"
  | "DominantMajor"
  | "Unnamed";

/**
 * The relation each key bears to the home key, by the mode of the home key and of the key, and by how many fifths the key's tonic lies above the home key's.
 * The mode of the key decides which relations it can bear: in a major home key, the relative and its kin are minor.
 */
const RELATIONS: Readonly<
  Record<Mode, Record<Mode, Readonly<Record<number, KeyRelation>>>>
> = {
  Major: {
    Major: { 0: "Home", 1: "Dominant", [-1]: "Subdominant" },
    Minor: {
      0: "Parallel",
      3: "Relative",
      4: "RelativeOfDominant",
      2: "RelativeOfSubdominant",
    },
  },
  Minor: {
    Minor: { 0: "Home", 1: "Dominant", [-1]: "Subdominant" },
    Major: {
      0: "Parallel",
      [-3]: "Relative",
      [-2]: "RelativeOfDominant",
      [-4]: "RelativeOfSubdominant",
      1: "DominantMajor",
    },
  },
};

/** Twelve fifths apart, two tonics sound the same and are spelled differently. */
const ENHARMONIC_FIFTHS = 12;

export function relationOf(key: Key, home: Key): KeyRelation {
  const fifths = fifthsOf(key.tonic) - fifthsOf(home.tonic);
  if (key.mode === home.mode && Math.abs(fifths) === ENHARMONIC_FIFTHS)
    return "Respelled";
  return RELATIONS[home.mode][key.mode][fifths] ?? "Unnamed";
}

/** Whether the two keys' signatures differ by at most one sharp or flat (Kostka, p. 300). */
export function isCloselyRelated(key: Key, home: Key): boolean {
  return Math.abs(signatureFifthsOf(key) - signatureFifthsOf(home)) <= 1;
}

const NUMERALS = ["I", "II", "III", "IV", "V", "VI", "VII"];
const MAJOR_STEPS = [0, 2, 4, 5, 7, 9, 11];
/** A key in a minor home key is measured against the natural minor scale (Kostka, p. 300). */
const NATURAL_MINOR_STEPS = [0, 2, 3, 5, 7, 8, 10];

/**
 * The Roman numeral of the key's tonic in the home key, capital for a major key and small for a minor one,
 * with a flat or sharp where the tonic lies off the home key's scale, as in "♭III" for E♭ major in C major.
 */
export function keyNumeralOf(key: Key, home: Key): string {
  const degree = modulo(
    letterIndexOf(key.tonic) - letterIndexOf(home.tonic),
    7,
  );
  const steps = home.mode === "Major" ? MAJOR_STEPS : NATURAL_MINOR_STEPS;
  const onScale = pitchClassOf(home.tonic) + (steps[degree] ?? 0);
  const alter = modulo(pitchClassOf(key.tonic) - onScale + 6, 12) - 6;
  const accidental = (alter < 0 ? "♭" : "♯").repeat(Math.abs(alter));
  const numeral = NUMERALS[degree] ?? "I";
  return `${accidental}${key.mode === "Major" ? numeral : numeral.toLowerCase()}`;
}

const KEY_NAME = /^([A-G])([♯♭]*) (major|minor)$/u;

/** The key a reading of the key row names, as in "E♭ major", or undefined for another reading of that row, such as a change of key. */
export function keyOfName(name: string): Key | undefined {
  const match = KEY_NAME.exec(name);
  if (match === null) return undefined;
  const [, letter = "C", accidentals = "", mode] = match;
  const alter = [...accidentals].reduce(
    (sum, sign) => sum + (sign === "♯" ? 1 : -1),
    0,
  );
  return {
    tonic: { letter, alter },
    mode: mode === "major" ? "Major" : "Minor",
  };
}
