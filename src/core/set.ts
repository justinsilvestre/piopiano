/** Functions on sets that behave like Elm's `Set`: listing a set goes in ascending order. */
import { compare } from "#core/compare.ts";

export type SetItem = number | string;

/** The items in ascending order. */
export function toList<T extends SetItem>(set: ReadonlySet<T>): T[] {
  return [...set].sort(compare);
}

export function insert<T extends SetItem>(
  item: T,
  set: ReadonlySet<T>,
): Set<T> {
  return new Set(set).add(item);
}

export function remove<T extends SetItem>(
  item: T,
  set: ReadonlySet<T>,
): Set<T> {
  const next = new Set(set);
  next.delete(item);
  return next;
}

export function union<T extends SetItem>(
  a: ReadonlySet<T>,
  b: ReadonlySet<T>,
): Set<T> {
  return new Set([...a, ...b]);
}

export function intersect<T extends SetItem>(
  a: ReadonlySet<T>,
  b: ReadonlySet<T>,
): Set<T> {
  return new Set([...a].filter((item) => b.has(item)));
}

/** The items of `a` that are not in `b`. */
export function diff<T extends SetItem>(
  a: ReadonlySet<T>,
  b: ReadonlySet<T>,
): Set<T> {
  return new Set([...a].filter((item) => !b.has(item)));
}
