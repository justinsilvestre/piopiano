/**
 * A set of pattern ids, kept as bits so that sets can be compared quickly and stored in a few numbers.
 * Each pattern of the catalog has the bit of its position in the catalog, so a change to the catalog's order changes the stored sets.
 * Ids that are not in the catalog are left out.
 */
import { idiv, modBy, range } from "#core/basics.ts";
import { filterMap } from "#core/list.ts";
import * as Pattern from "#state/sightReading/pattern.ts";

/** Three numbers of 30 bits each, lowest positions first, which stay within the range of JavaScript's bitwise operations and are never negative. */
export type PatternSet = Readonly<{
  low: number;
  middle: number;
  high: number;
}>;

const bitsPerWord = 30;

/** The number of patterns a set can hold. */
export const capacity = 3 * bitsPerWord;

const positions: ReadonlyMap<string, number> = new Map(
  Pattern.catalog.map((pattern, position) => [pattern.id, position]),
);

const ids: readonly string[] = Pattern.catalog.map((pattern) => pattern.id);

const empty = { low: 0, middle: 0, high: 0 } satisfies PatternSet;

export function fromIds(patternIds: readonly string[]): PatternSet {
  let set: PatternSet = empty;
  for (const id of patternIds) {
    const position = positions.get(id);
    if (position !== undefined) set = union(single(position), set);
  }
  return set;
}

function single(position: number): PatternSet {
  const bit = 1 << modBy(bitsPerWord, position);
  switch (idiv(position, bitsPerWord)) {
    case 0:
      return { low: bit, middle: 0, high: 0 };

    case 1:
      return { low: 0, middle: bit, high: 0 };

    default:
      return { low: 0, middle: 0, high: bit };
  }
}

/** The ids in the set, in catalog order. */
export function toIds(set: PatternSet): readonly string[] {
  return filterMap(
    (position) => ids[position],
    range(0, ids.length - 1).filter(
      (position) => !isEmpty(intersect(single(position), set)),
    ),
  );
}

export function member(id: string, set: PatternSet): boolean {
  const position = positions.get(id);
  if (position === undefined) return false;
  return !isEmpty(intersect(single(position), set));
}

export function union(a: PatternSet, b: PatternSet): PatternSet {
  return {
    low: a.low | b.low,
    middle: a.middle | b.middle,
    high: a.high | b.high,
  };
}

export function intersect(a: PatternSet, b: PatternSet): PatternSet {
  return {
    low: a.low & b.low,
    middle: a.middle & b.middle,
    high: a.high & b.high,
  };
}

export function isEmpty({ low, middle, high }: PatternSet): boolean {
  return low === 0 && middle === 0 && high === 0;
}

/** Whether every id of the first set is in the second. */
export function isSubsetOf(a: PatternSet, b: PatternSet): boolean {
  return (
    (a.low & b.low) === a.low &&
    (a.middle & b.middle) === a.middle &&
    (a.high & b.high) === a.high
  );
}

/**
 * The set as numbers of 30 bits each, lowest positions first, for storage.
 * Trailing numbers that hold no ids are left out, so that the stored form only grows when the catalog does.
 */
export function toWords({ low, middle, high }: PatternSet): readonly number[] {
  return dropZeros([high, middle, low]).reverse();
}

function dropZeros(words: readonly number[]): number[] {
  let start = 0;
  while (start < words.length && words[start] === 0) start++;
  return words.slice(start);
}

/** The set from the numbers `toWords` gives. Missing numbers hold no ids. */
export function fromWords(words: readonly number[]): PatternSet {
  const [low = 0, middle = 0, high = 0] = words;
  return { low, middle, high };
}
