/**
 * Reference distributions of the twelve pitch classes in major and minor keys,
 * and how closely a measured distribution matches one.
 * A pitch class is a note name regardless of octave, numbered by semitones from C.
 */
import { map2, sum } from "#core/list.ts";

/**
 * How much each pitch class sounds in a typical major and minor key,
 * listed by semitones above the tonic.
 */
export type KeyProfile = Readonly<{
  major: readonly number[];
  minor: readonly number[];
}>;

/**
 * The Bellman–Budge profiles, measured from chords in classical music, which confuse neighbouring keys less
 * than profiles derived from melodies do. Values are from the `BellmanBudge` class in music21's
 * `music21/analysis/discrete.py`, which takes them from <https://extras.humdrum.org/man/keycor/>.
 */
export const bellmanBudge = {
  major: [
    16.8, 0.86, 12.95, 1.41, 13.49, 11.93, 1.25, 20.28, 1.8, 8.04, 0.62, 10.57,
  ],
  minor: [
    18.16, 0.69, 12.99, 13.34, 1.07, 11.15, 1.38, 21.07, 7.49, 1.53, 0.92,
    10.21,
  ],
} satisfies KeyProfile;

/** Turns a profile listed from the tonic into one listed from C, for a key whose tonic is the given pitch class. */
export function rotated(
  tonic: number,
  profile: readonly number[],
): readonly number[] {
  const split = profile.length - tonic;
  return [...drop(split, profile), ...take(split, profile)];
}

function take(count: number, items: readonly number[]): readonly number[] {
  return items.slice(0, Math.max(0, count));
}

function drop(count: number, items: readonly number[]): readonly number[] {
  return items.slice(Math.max(0, count));
}

/** A list of numbers made ready for working out many correlations with other lists. */
export type Prepared = Readonly<{
  deviations: readonly number[];
  sumOfSquares: number;
}>;

export function prepare(values: readonly number[]): Prepared {
  const found = deviations(values);
  return { deviations: found, sumOfSquares: sumOfSquares(found) };
}

/** The Pearson correlation of two prepared lists of the same length, from -1 to 1, or 0 when either list is constant. */
export function correlationOf(first: Prepared, second: Prepared): number {
  const spread = Math.sqrt(first.sumOfSquares * second.sumOfSquares);
  if (spread === 0) return 0;
  return (
    sum(map2((a, b) => a * b, first.deviations, second.deviations)) / spread
  );
}

function deviations(values: readonly number[]): readonly number[] {
  const mean = sum(values) / Math.max(1, values.length);
  return values.map((value) => value - mean);
}

function sumOfSquares(values: readonly number[]): number {
  return sum(values.map((value) => value * value));
}
