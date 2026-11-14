/** Keys: their scales, their signatures, and which keys lie close to each other. */
import {
  fifthsOf,
  modulo,
  nameOf,
  type PitchClass,
  pitchClassOf,
  transposed,
} from "#state/harmonicAnalysis/observations/pitch.ts";
import {
  type Chord,
  pitchClassesOf,
} from "#state/harmonicAnalysis/patterns/chord.ts";
import {
  kostka,
  type Pattern,
} from "#state/harmonicAnalysis/patterns/pattern.ts";
import type { KeySignature } from "#state/score/keySignature.ts";
import type { Spelling } from "#state/score/notation.ts";

export type Mode = "Major" | "Minor";

export type Key = Readonly<{ tonic: Spelling; mode: Mode }>;

export const majorKey: Pattern = {
  id: "key-major",
  name: "Major key",
  layer: "Key",
  definition:
    "Music in a major key centers on its tonic and draws its notes from the major scale built on that tonic, whose half steps lie between degrees 3 and 4 and between 7 and 8.",
  citation: kostka(5),
  presupposes: [],
};

export const minorKey: Pattern = {
  id: "key-minor",
  name: "Minor key",
  layer: "Key",
  definition:
    "Music in a minor key centers on its tonic and draws its notes from the natural minor scale, with the sixth and seventh degrees either lowered or raised, as in the harmonic and melodic forms.",
  citation: kostka(10),
  presupposes: [],
};

export const keySignature: Pattern = {
  id: "key-signature",
  name: "Key signature",
  layer: "Key",
  definition:
    "The sharps or flats written at the start of each staff, which apply throughout. A major key and its relative minor share one signature.",
  citation: kostka(6),
  presupposes: [],
};

export const modulation: Pattern = {
  id: "modulation",
  name: "Modulation",
  layer: "Key",
  definition: "A shift of tonal center within a movement.",
  citation: kostka(298),
  presupposes: ["key-major"],
};

const MAJOR_STEPS = [0, 2, 4, 5, 7, 9, 11];
/** The natural minor scale with the raised sixth and seventh of the harmonic and melodic forms. */
const MINOR_STEPS = [0, 2, 3, 5, 7, 8, 9, 10, 11];

const collectionsByKey = new WeakMap<Key, ReadonlySet<PitchClass>>();

/** The pitch classes the key's scale draws on. Kept once worked out, since the engine asks for them very often. */
export function collectionOf(key: Key): ReadonlySet<PitchClass> {
  const known = collectionsByKey.get(key);
  if (known !== undefined) return known;
  const tonic = pitchClassOf(key.tonic);
  const steps = key.mode === "Major" ? MAJOR_STEPS : MINOR_STEPS;
  const found = new Set(steps.map((step) => modulo(tonic + step, 12)));
  collectionsByKey.set(key, found);
  return found;
}

export function isInScale(key: Key, pitchClass: PitchClass): boolean {
  return collectionOf(key).has(pitchClass);
}

/** Whether the pitch class is the raised sixth degree of a minor key, which belongs to the scale only on the way up to the raised seventh. */
export function isRaisedSixth(key: Key, pitchClass: PitchClass): boolean {
  return (
    key.mode === "Minor" &&
    pitchClass === modulo(pitchClassOf(key.tonic) + 9, 12)
  );
}

export function isRaisedSeventh(key: Key, pitchClass: PitchClass): boolean {
  return (
    key.mode === "Minor" &&
    pitchClass === modulo(pitchClassOf(key.tonic) + 11, 12)
  );
}

/**
 * Whether every note of the chord is in the key's scale. In a minor key, chords draw on the harmonic minor scale:
 * the raised seventh, and the sixth only in its lowered form, since harmony in minor tends to follow that form.
 */
export function isDiatonic(chord: Chord, key: Key): boolean {
  const collection = collectionOf(key);
  return pitchClassesOf(chord).every(
    (pitchClass) =>
      collection.has(pitchClass) && !isRaisedSixth(key, pitchClass),
  );
}

/** The number of sharps in the key's signature, or minus the number of flats. */
export function signatureFifthsOf(key: Key): number {
  return fifthsOf(key.tonic) - (key.mode === "Minor" ? 3 : 0);
}

export function hasSignature(key: Key, signature: KeySignature): boolean {
  return signatureFifthsOf(key) === signature.fifths;
}

/** Keys whose signatures differ by at most one sharp or flat, in both modes, other than the key itself. */
export function closelyRelated(key: Key): readonly Key[] {
  return allKeys().filter(
    (other) =>
      Math.abs(signatureFifthsOf(other) - signatureFifthsOf(key)) <= 1 &&
      keyId(other) !== keyId(key),
  );
}

/** Every key whose signature has at most seven sharps or flats. */
export function allKeys(): readonly Key[] {
  return everyKey;
}

export function keyId(key: Key): string {
  return `${nameOf(key.tonic)}${key.mode === "Major" ? "" : "m"}`;
}

/** The key in words, such as "C major". */
export function keyName(key: Key): string {
  return `${nameOf(key.tonic)} ${key.mode === "Major" ? "major" : "minor"}`;
}

function spellingAtFifths(count: number): Spelling {
  return transposed(
    { letter: "C", alter: 0 },
    modulo(count * 4, 7),
    modulo(count * 7, 12),
  );
}

const everyKey: readonly Key[] = Array.from(
  { length: 15 },
  (_, index) => index - 7,
).flatMap((count) => [
  { tonic: spellingAtFifths(count), mode: "Major" as const },
  { tonic: spellingAtFifths(count + 3), mode: "Minor" as const },
]);
