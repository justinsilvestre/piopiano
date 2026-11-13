/**
 * Functions on maps that behave like Elm's `Dict`: updates return a new map, and listing a map's contents
 * goes in ascending order of its keys, whatever order they were inserted in.
 * Keys are numbers or strings. A map with tuple keys uses a string key, such as `${a},${b}`, and sorts its entries itself.
 */
import { compare } from "#core/compare.ts";

export type DictKey = number | string;

export function fromList<K extends DictKey, V>(
  entries: Iterable<readonly [K, V]>,
): Map<K, V> {
  return new Map(entries);
}

/** The entries in ascending order of their keys. */
export function toList<K extends DictKey, V>(
  dict: ReadonlyMap<K, V>,
): [K, V][] {
  return [...dict].sort(([a], [b]) => compare(a, b));
}

export function keys<K extends DictKey, V>(dict: ReadonlyMap<K, V>): K[] {
  return toList(dict).map(([key]) => key);
}

export function values<K extends DictKey, V>(dict: ReadonlyMap<K, V>): V[] {
  return toList(dict).map(([, value]) => value);
}

export function insert<K extends DictKey, V>(
  key: K,
  value: V,
  dict: ReadonlyMap<K, V>,
): Map<K, V> {
  return new Map(dict).set(key, value);
}

export function remove<K extends DictKey, V>(
  key: K,
  dict: ReadonlyMap<K, V>,
): Map<K, V> {
  const next = new Map(dict);
  next.delete(key);
  return next;
}

/** Changes, adds, or removes the value at a key, like Elm's `Dict.update`. */
export function update<K extends DictKey, V>(
  key: K,
  change: (value: V | undefined) => V | undefined,
  dict: ReadonlyMap<K, V>,
): Map<K, V> {
  const value = change(dict.get(key));
  return value === undefined ? remove(key, dict) : insert(key, value, dict);
}

export function map<K extends DictKey, A, B>(
  change: (key: K, value: A) => B,
  dict: ReadonlyMap<K, A>,
): Map<K, B> {
  return new Map([...dict].map(([key, value]) => [key, change(key, value)]));
}

export function filter<K extends DictKey, V>(
  keep: (key: K, value: V) => boolean,
  dict: ReadonlyMap<K, V>,
): Map<K, V> {
  return new Map([...dict].filter(([key, value]) => keep(key, value)));
}

/** Folds over the entries in ascending order of their keys. */
export function foldl<K extends DictKey, V, A>(
  step: (key: K, value: V, acc: A) => A,
  initial: A,
  dict: ReadonlyMap<K, V>,
): A {
  return toList(dict).reduce(
    (acc, [key, value]) => step(key, value, acc),
    initial,
  );
}

/** Folds over the entries in descending order of their keys. */
export function foldr<K extends DictKey, V, A>(
  step: (key: K, value: V, acc: A) => A,
  initial: A,
  dict: ReadonlyMap<K, V>,
): A {
  return toList(dict).reduceRight(
    (acc, [key, value]) => step(key, value, acc),
    initial,
  );
}

/** Combines two maps, preferring the first one's value where both have a key, like Elm's `Dict.union`. */
export function union<K extends DictKey, V>(
  preferred: ReadonlyMap<K, V>,
  other: ReadonlyMap<K, V>,
): Map<K, V> {
  return new Map([...other, ...preferred]);
}
