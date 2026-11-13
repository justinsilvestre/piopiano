/** A value Elm can compare and sort: a number, a string, or a tuple or list of such values. */
export type Comparable = number | string | readonly Comparable[];

/** Orders two comparable values as Elm's `compare` does: numbers and strings naturally, tuples and lists element by element. */
export function compare(a: Comparable, b: Comparable): -1 | 0 | 1 {
  if (Array.isArray(a) && Array.isArray(b)) return compareLists(a, b);
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

function compareLists(a: readonly Comparable[], b: readonly Comparable[]) {
  const length = Math.min(a.length, b.length);
  for (let index = 0; index < length; index++) {
    const order = compare(a[index] as Comparable, b[index] as Comparable);
    if (order !== 0) return order;
  }
  return compare(a.length, b.length);
}

/** Sorts by a comparable key, keeping the original order of equal keys, like Elm's `List.sortBy`. */
export function sortBy<T>(
  key: (item: T) => Comparable,
  items: readonly T[],
): T[] {
  return items
    .map((item) => [key(item), item] as const)
    .sort(([a], [b]) => compare(a, b))
    .map(([, item]) => item);
}

/** Sorts comparable values in ascending order, like Elm's `List.sort`. */
export function sort<T extends Comparable>(items: readonly T[]): T[] {
  return [...items].sort(compare);
}

/** The larger of two comparable values; the first when they are equal. */
export function max<T extends Comparable>(a: T, b: T): T {
  return compare(a, b) === -1 ? b : a;
}

/** The smaller of two comparable values; the first when they are equal. */
export function min<T extends Comparable>(a: T, b: T): T {
  return compare(a, b) === 1 ? b : a;
}
