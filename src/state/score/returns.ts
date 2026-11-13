/**
 * Finds passages that return from earlier in a piece, as written or in another key.
 *
 * Two measures match when at least 80% of their struck notes agree in onset and pitch,
 * either as written or with every note moved by the interval between the two measures' lowest notes.
 * A return is a run of at least four matching measures, compared with the earliest passage it matches.
 */

import { range } from "#core/basics.ts";
import { equals } from "#core/equals.ts";
import { filterMap, minimum } from "#core/list.ts";
import * as Outline from "#state/score/outline.ts";

/**
 * A passage of `length` measures beginning at position `start` that repeats the passage beginning at `original`.
 * `shift` is how many semitones the first measure is moved by, 0 when it returns in the same key,
 * and `exact` tells whether every measure returns note for note.
 */
export type Return = Readonly<{
  start: number;
  original: number;
  length: number;
  shift: number;
  exact: boolean;
}>;

/** The fewest measures a passage must span to count as a return. */
const minimumLength = 4;

/** The share of notes two measures must have in common to match. */
const similarity = 0.8;

type Fingerprint = Readonly<{
  notes: readonly number[];
  count: number;
  lowest: number;
}>;

export function find(outline: Outline.Outline): Return[] {
  const prints = outline.map((facts) => fingerprint(facts.fingerprint));
  return filterMap(
    (start) => returnAt(prints, start),
    range(1, Outline.lastIndex(outline)),
  );
}

function fingerprint(notes: readonly number[]): Fingerprint {
  return {
    notes,
    count: notes.length,
    lowest: minimum(notes.map((note) => Outline.pitchOf(note))) ?? 0,
  };
}

/**
 * The return beginning at a measure, compared with the earliest passage it repeats, if any.
 * A measure that continues a match of the measure before it does not begin a return.
 */
function returnAt(
  prints: readonly Fingerprint[],
  start: number,
): Return | undefined {
  return firstJust(
    (original) => {
      if (matches(prints, start - 1, original - 1)) return undefined;
      const length = runLength(prints, start, original, 0);
      return length >= minimumLength
        ? describeReturn(prints, start, original, length)
        : undefined;
    },
    range(0, start - 1),
  );
}

function runLength(
  prints: readonly Fingerprint[],
  start: number,
  original: number,
  run: number,
): number {
  let length = run;
  while (
    original + length < start &&
    matches(prints, start + length, original + length)
  )
    length = length + 1;
  return length;
}

function describeReturn(
  prints: readonly Fingerprint[],
  start: number,
  original: number,
  length: number,
): Return {
  const pairs = filterMap(
    (offset) => {
      const earlier = prints[original + offset];
      const later = prints[start + offset];
      return earlier === undefined || later === undefined
        ? undefined
        : ([earlier, later] as const);
    },
    range(0, length - 1),
  );
  const first = pairs[0];
  const shift =
    first === undefined || isSimilar(0, first[0], first[1])
      ? 0
      : first[1].lowest - first[0].lowest;
  return {
    start,
    original,
    length,
    shift,
    exact: pairs.every(([earlier, later]) =>
      equals(earlier.notes, later.notes),
    ),
  };
}

function matches(
  prints: readonly Fingerprint[],
  later: number,
  earlier: number,
): boolean {
  const a = earlier >= 0 ? prints[earlier] : undefined;
  const b = later >= 0 ? prints[later] : undefined;
  if (a === undefined || b === undefined) return false;
  return (
    isSimilar(0, a, b) ||
    (b.lowest !== a.lowest && isSimilar(b.lowest - a.lowest, a, b))
  );
}

/** Whether two measures share enough notes once the first is moved by `shift` semitones. */
function isSimilar(shift: number, a: Fingerprint, b: Fingerprint): boolean {
  const larger = Math.max(a.count, b.count);
  return (
    a.count > 0 &&
    b.count > 0 &&
    Math.min(a.count, b.count) >= similarity * larger &&
    shared(transposed(shift, a.notes), b.notes, 0) >= similarity * larger
  );
}

function transposed(
  shift: number,
  notes: readonly number[],
): readonly number[] {
  return shift === 0 ? notes : notes.map((note) => note + shift);
}

/** How many notes two sorted lists have in common, counting repeated notes as often as both lists have them. */
function shared(
  first: readonly number[],
  second: readonly number[],
  count: number,
): number {
  let common = count;
  let x = 0;
  let y = 0;
  while (x < first.length && y < second.length) {
    const left = first[x] as number;
    const right = second[y] as number;
    if (left === right) {
      common = common + 1;
      x = x + 1;
      y = y + 1;
    } else if (left < right) x = x + 1;
    else y = y + 1;
  }
  return common;
}

function firstJust<A, B>(
  toMaybe: (item: A) => B | undefined,
  items: readonly A[],
): B | undefined {
  for (const item of items) {
    const found = toMaybe(item);
    if (found !== undefined) return found;
  }
  return undefined;
}
