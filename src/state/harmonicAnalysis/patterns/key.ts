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
  burstein,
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
  definition:
    "A change of key, longer and more substantial than a tonicization, whose new tonic is confirmed by a cadence. Except from a minor key to its relative major, it brings in notes foreign to the old key, usually as accidentals.",
  citation: burstein(368),
  variants: [
    {
      text: "Kostka defines it as a shift of tonal center within a movement, requires no cadence, and calls the line between it and tonicization blurry, depending on the listener.",
      citation: kostka(298),
    },
  ],
  presupposes: ["key-major", "authentic-cadence"],
};

export const commonToneModulation: Pattern = {
  id: "common-tone-modulation",
  name: "Common-tone modulation",
  layer: "Key",
  definition:
    "A modulation in which the last chord before the change shares a tone with the first chord after it, so that one tone rather than a whole chord serves as the pivot.",
  citation: burstein(455),
  presupposes: ["modulation"],
};

export const enharmonicModulation: Pattern = {
  id: "enharmonic-modulation",
  name: "Enharmonic modulation",
  layer: "Key",
  definition:
    "A modulation through a chord reinterpreted enharmonically: a diminished seventh chord heard as vii°⁷ in one key and resolved as vii°⁷ in another, or a German augmented sixth chord resolved as a dominant seventh, or the reverse.",
  citation: burstein(457),
  presupposes: [
    "modulation",
    "seventh-DiminishedSeventh",
    "augmented-sixth-GermanSixth",
  ],
};

export const abruptModulation: Pattern = {
  id: "abrupt-modulation",
  name: "Abrupt modulation",
  layer: "Key",
  definition:
    "A change of tonal center made without a pivot chord, an enharmonically reinterpreted pivot, or a common tone.",
  citation: burstein(462),
  variants: [
    {
      text: "Kostka calls a modulation with no pivot a direct modulation, or a phrase modulation when it comes between phrases.",
      citation: kostka(322),
    },
  ],
  presupposes: ["modulation"],
};

export const pivotChord: Pattern = {
  id: "pivot-chord",
  name: "Pivot chord",
  layer: "Key",
  definition:
    "A chord, diatonic in both keys, that is first heard in the old key and then reinterpreted in the new one, smoothing the way from one to the other.",
  citation: burstein(371),
  variants: [
    {
      text: "Kostka also lets an altered chord be the common chord, such as a secondary dominant, a borrowed chord or the Neapolitan in one key or both, and it may then be the first chord to signal the new key.",
      citation: kostka(313),
    },
  ],
  presupposes: ["modulation", "diatonic-chord"],
};

export const sequentialModulation: Pattern = {
  id: "sequential-modulation",
  name: "Sequential modulation",
  layer: "Key",
  definition:
    "A modulation brought about by a sequence, often of a whole phrase, melody and harmony, restated at once in a new key.",
  citation: kostka(314),
  presupposes: ["modulation", "sequence"],
};

export const monophonicModulation: Pattern = {
  id: "monophonic-modulation",
  name: "Monophonic modulation",
  layer: "Key",
  definition:
    "A modulation carried out by a single unaccompanied line, whose implied harmonies lead to the new key.",
  citation: kostka(322),
  presupposes: ["modulation"],
};

/** The conditions of a key's definition, and the evidence that opens one, as the analysis checks them. */
export const keyConditions = {
  signature: "The written key signature is the key's.",
  center: "A chord that could be its tonic or its dominant sounds.",
  scale: "Its notes belong to its scale.",
  heard: "The notes heard here fit this key.",
  change:
    "The notes from here fit the new key well enough to outweigh the cost of a change of key.",
  confirmed: "An authentic cadence confirms the new key.",
  foreign:
    "Notes foreign to the old key lead to the cadence, unless the old key is minor and the new one its relative major.",
  leaves:
    "A cadence in another key confirms a change of key, which this key gives way to.",
  stays:
    "The key heard until here goes on, and the notes outside it only decorate it.",
} as const;

/** Whether the second key is the relative major of the first. */
export function isRelativeMajorOf(minor: Key, major: Key): boolean {
  return (
    minor.mode === "Minor" &&
    major.mode === "Major" &&
    signatureFifthsOf(minor) === signatureFifthsOf(major)
  );
}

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

/** Whether every note of the chord is in the key's scale. */
export function isDiatonic(chord: Chord, key: Key): boolean {
  const collection = collectionOf(key);
  return pitchClassesOf(chord).every((pitchClass) =>
    collection.has(pitchClass),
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
  const known = relatedByKey.get(keyId(key));
  if (known !== undefined) return known;
  const related = allKeys().filter(
    (other) =>
      Math.abs(signatureFifthsOf(other) - signatureFifthsOf(key)) <= 1 &&
      keyId(other) !== keyId(key),
  );
  relatedByKey.set(keyId(key), related);
  return related;
}

const relatedByKey = new Map<string, readonly Key[]>();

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

/**
 * How well the notes fit the key: the share of their pitch classes that belong to its scale, or 1 when there are none.
 * A scale is a set of pitch classes, so a note heard again says nothing new about it.
 */
export function keyFit(
  key: Key,
  notes: readonly { pitchClass: PitchClass }[],
): number {
  const heard = [...new Set(notes.map((note) => note.pitchClass))];
  if (heard.length === 0) return 1;
  return (
    heard.filter((pitchClass) => isInScale(key, pitchClass)).length /
    heard.length
  );
}
