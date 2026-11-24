/**
 * How well a stretch of music fits each of the 24 keys, after David Temperley's key-finding model
 * (The Cognition of Basic Musical Structures, MIT Press 2001, chapter 7).
 * Keys are numbered by index: 0–11 are the major keys on pitch classes 0–11, and 12–23 the minor keys on pitch classes 0–11.
 */
import {
  modulo,
  pitchClassOf,
} from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import {
  allKeys,
  type Key,
  signatureFifthsOf,
} from "#state/harmonicAnalysis/patterns/key.ts";

/** Temperley's revised key profiles, by scale degree in semitones above the tonic (figure 7.5, p. 180). */
export const MAJOR_PROFILE = [5, 2, 3.5, 2, 4.5, 4, 2, 4.5, 2, 3.5, 1.5, 4];
export const MINOR_PROFILE = [5, 2, 3.5, 4.5, 2, 4, 2, 4.5, 3.5, 2, 1.5, 4];

export const KEY_COUNT = 24;

/** The notes of a segment as the model hears them: the pitch classes present, as a 12-bit mask, and the segment's length in seconds. */
export type HeardSegment = Readonly<{ pitchClasses: number; seconds: number }>;

/**
 * The segment's score for every key, by key index: the sum of the key's profile values over the pitch classes present,
 * each counted once (pp. 180–181), times the segment's length in seconds (p. 188).
 */
export function keyScoresOf(segment: HeardSegment): Float64Array {
  const scores = new Float64Array(KEY_COUNT);
  for (let key = 0; key < KEY_COUNT; key++) {
    let sum = 0;
    for (let pitchClass = 0; pitchClass < 12; pitchClass++)
      if (segment.pitchClasses & (1 << pitchClass))
        sum += profileValue(key, pitchClass);
    scores[key] = sum * segment.seconds;
  }
  return scores;
}

/** The index of the key: its tonic's pitch class, plus 12 for a minor key. */
export function keyIndexOf(key: Key): number {
  return pitchClassOf(key.tonic) + (key.mode === "Minor" ? 12 : 0);
}

/**
 * The key with the given index, spelled as the enharmonic whose signature lies nearest the given one,
 * and with fewer sharps or flats when two lie equally near. Only keys with at most seven sharps or flats are considered.
 */
export function keyOfIndex(index: number, signatureFifths: number): Key {
  const spellings = spellingsByIndex[index] ?? [];
  const distance = (key: Key) =>
    Math.abs(signatureFifthsOf(key) - signatureFifths);
  return spellings.reduce((best, key) =>
    distance(key) < distance(best) ||
    (distance(key) === distance(best) &&
      Math.abs(signatureFifthsOf(key)) < Math.abs(signatureFifthsOf(best)))
      ? key
      : best,
  );
}

const spellingsByIndex: readonly (readonly Key[])[] = Array.from(
  { length: KEY_COUNT },
  (_, index) => allKeys().filter((key) => keyIndexOf(key) === index),
);

function profileValue(key: number, pitchClass: number): number {
  const profile = key >= 12 ? MINOR_PROFILE : MAJOR_PROFILE;
  return profile[modulo(pitchClass - (key % 12), 12)] ?? 0;
}
