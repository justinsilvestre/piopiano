/**
 * List functions with the same results as their counterparts in Elm's `List` and `List.Extra`,
 * for the ones that JavaScript's arrays lack or that behave differently there.
 * Wherever Elm compares items for equality, these compare them structurally.
 */
import { type Comparable, compare } from "#core/compare.ts";
import { equals } from "#core/equals.ts";

export function last<T>(items: readonly T[]): T | undefined {
  return items[items.length - 1];
}

/** The first result that is not `undefined`, like `List.Extra.findMap`. */
export function findMap<T, U>(
  find: (item: T) => U | undefined,
  items: readonly T[],
): U | undefined {
  for (const item of items) {
    const found = find(item);
    if (found !== undefined) return found;
  }
  return undefined;
}

/** Keeps the results that are not `undefined`, like `List.filterMap`. */
export function filterMap<T, U>(
  find: (item: T) => U | undefined,
  items: readonly T[],
): U[] {
  const found: U[] = [];
  for (const item of items) {
    const result = find(item);
    if (result !== undefined) found.push(result);
  }
  return found;
}

/** Drops later duplicates, comparing items structurally. */
export function unique<T>(items: readonly T[]): T[] {
  return uniqueBy((item) => item, items);
}

/** Drops later items whose key equals an earlier item's, comparing keys structurally. */
export function uniqueBy<T, K>(key: (item: T) => K, items: readonly T[]): T[] {
  const seen: K[] = [];
  const kept: T[] = [];
  for (const item of items) {
    const itemKey = key(item);
    const isPrimitive = typeof itemKey !== "object" || itemKey === null;
    if (
      isPrimitive
        ? seen.includes(itemKey)
        : seen.some((other) => equals(other, itemKey))
    )
      continue;
    seen.push(itemKey);
    kept.push(item);
  }
  return kept;
}

/** Tells whether no two items are structurally equal. */
export function allDifferent<T>(items: readonly T[]): boolean {
  return unique(items).length === items.length;
}

/**
 * Groups runs of neighbouring items, each item joining the group while `isSameGroup(previous, item)` holds.
 * Each group is its first item and the rest, as in `List.Extra.groupWhile`.
 */
export function groupWhile<T>(
  isSameGroup: (previous: T, item: T) => boolean,
  items: readonly T[],
): [T, T[]][] {
  const groups: [T, T[]][] = [];
  let previous: T | undefined;
  for (const [index, item] of items.entries()) {
    const current = groups[groups.length - 1];
    if (index > 0 && current !== undefined && isSameGroup(previous as T, item))
      current[1].push(item);
    else groups.push([item, []]);
    previous = item;
  }
  return groups;
}

/** Groups runs of structurally equal neighbouring items, as in `List.Extra.group`. */
export function group<T>(items: readonly T[]): [T, T[]][] {
  return groupWhile(equals, items);
}

/** Splits items into groups of `size`, the last one possibly shorter, as in `List.Extra.greedyGroupsOf`. */
export function greedyGroupsOf<T>(size: number, items: readonly T[]): T[][] {
  const groups: T[][] = [];
  for (let start = 0; start < items.length; start += size)
    groups.push(items.slice(start, start + size));
  return groups;
}

/** The first item with the smallest key, as in `List.Extra.minimumBy`. */
export function minimumBy<T>(
  key: (item: T) => Comparable,
  items: readonly T[],
): T | undefined {
  return extremeBy(key, items, -1);
}

/** The first item with the largest key, as in `List.Extra.maximumBy`. */
export function maximumBy<T>(
  key: (item: T) => Comparable,
  items: readonly T[],
): T | undefined {
  return extremeBy(key, items, 1);
}

function extremeBy<T>(
  key: (item: T) => Comparable,
  items: readonly T[],
  direction: 1 | -1,
) {
  let best: [T, Comparable] | undefined;
  for (const item of items) {
    const itemKey = key(item);
    if (best === undefined || compare(itemKey, best[1]) === direction)
      best = [item, itemKey];
  }
  return best?.[0];
}

/** The smallest item, as in `List.minimum`. */
export function minimum<T extends Comparable>(
  items: readonly T[],
): T | undefined {
  return minimumBy((item) => item, items);
}

/** The largest item, as in `List.maximum`. */
export function maximum<T extends Comparable>(
  items: readonly T[],
): T | undefined {
  return maximumBy((item) => item, items);
}

/** Pairs items at the same index, stopping at the end of the shorter list, as in `List.map2`. */
export function map2<A, B, C>(
  combine: (a: A, b: B) => C,
  as: readonly A[],
  bs: readonly B[],
): C[] {
  const length = Math.min(as.length, bs.length);
  const combined: C[] = [];
  for (let index = 0; index < length; index++)
    combined.push(combine(as[index] as A, bs[index] as B));
  return combined;
}

export function zip<A, B>(as: readonly A[], bs: readonly B[]): [A, B][] {
  return map2((a, b) => [a, b], as, bs);
}

/** The first items while `keep` holds, as in `List.Extra.takeWhile`. */
export function takeWhile<T>(
  keep: (item: T) => boolean,
  items: readonly T[],
): T[] {
  const end = items.findIndex((item) => !keep(item));
  return end === -1 ? [...items] : items.slice(0, end);
}

/** The items after the first ones for which `drop` holds, as in `List.Extra.dropWhile`. */
export function dropWhile<T>(
  drop: (item: T) => boolean,
  items: readonly T[],
): T[] {
  const start = items.findIndex((item) => !drop(item));
  return start === -1 ? [] : items.slice(start);
}

/** The items before the last ones for which `drop` holds, as in `List.Extra.dropWhileRight`. */
export function dropWhileRight<T>(
  drop: (item: T) => boolean,
  items: readonly T[],
): T[] {
  let end = items.length;
  while (end > 0 && drop(items[end - 1] as T)) end--;
  return items.slice(0, end);
}

/** Splits the items before the first one for which `isBreak` holds, as in `List.Extra.break`. */
export function breakAt<T>(
  isBreak: (item: T) => boolean,
  items: readonly T[],
): [T[], T[]] {
  const index = items.findIndex(isBreak);
  return index === -1
    ? [[...items], []]
    : [items.slice(0, index), items.slice(index)];
}

/** Splits the items into those for which `keep` holds and the rest, as in `List.partition`. */
export function partition<T>(
  keep: (item: T) => boolean,
  items: readonly T[],
): [T[], T[]] {
  const kept: T[] = [];
  const rest: T[] = [];
  for (const item of items) (keep(item) ? kept : rest).push(item);
  return [kept, rest];
}

/** The successive results of a left fold, starting with the initial value, as in `List.Extra.scanl`. */
export function scanl<T, A>(
  step: (item: T, acc: A) => A,
  initial: A,
  items: readonly T[],
): A[] {
  const results = [initial];
  let acc = initial;
  for (const item of items) {
    acc = step(item, acc);
    results.push(acc);
  }
  return results;
}

/** Rows become columns; rows longer than the shortest one lose their extra items, as in `List.Extra.transpose`. */
export function transpose<T>(rows: readonly (readonly T[])[]): T[][] {
  const width = Math.min(...rows.map((row) => row.length));
  if (rows.length === 0) return [];
  return Array.from({ length: width }, (_, column) =>
    rows.map((row) => row[column] as T),
  );
}

/**
 * Gathers each item with the later items `isSame` pairs it with, keeping the order of first appearance,
 * as in `List.Extra.gatherWith`.
 */
export function gatherWith<T>(
  isSame: (a: T, b: T) => boolean,
  items: readonly T[],
): [T, T[]][] {
  const groups: [T, T[]][] = [];
  let rest = [...items];
  while (rest.length > 0) {
    const [first, ...others] = rest as [T, ...T[]];
    const [same, different] = partition((item) => isSame(first, item), others);
    groups.push([first, same]);
    rest = different;
  }
  return groups;
}

/** Every index at which an item structurally equal to `item` appears. */
export function elemIndices<T>(item: T, items: readonly T[]): number[] {
  return items.flatMap((other, index) => (equals(other, item) ? [index] : []));
}

/** The first index at which an item structurally equal to `item` appears. */
export function elemIndex<T>(item: T, items: readonly T[]): number | undefined {
  const index = items.findIndex((other) => equals(other, item));
  return index === -1 ? undefined : index;
}

/** Tells whether an item structurally equal to `item` is in the list, as `List.member` does. */
export function member<T>(item: T, items: readonly T[]): boolean {
  return typeof item !== "object" || item === null
    ? items.includes(item)
    : items.some((other) => equals(other, item));
}

export function sum(numbers: readonly number[]): number {
  let total = 0;
  for (const n of numbers) total += n;
  return total;
}
