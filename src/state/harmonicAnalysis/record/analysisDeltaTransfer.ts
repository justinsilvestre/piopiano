/**
 * Readies what the analysis gained at an event for copying to another thread, and takes it back.
 * The catalog's patterns and general rules hold the functions that test the music, which cannot be copied,
 * so each is sent as its place in the catalog and replaced by the catalog's own object when it arrives.
 * A copy brings a new copy of every string in it, though most, such as the ids of hypotheses, recur at every event,
 * so the strings received are kept once each.
 */
import {
  generalRules,
  patterns,
} from "#state/harmonicAnalysis/patterns/catalog.ts";

/** A catalog entry as it is sent: its place among the catalog's patterns and general rules. */
type Reference = Readonly<{ catalogEntry: number }>;

const entries: readonly object[] = [...patterns, ...generalRules];
const placeOf = new Map(entries.map((entry, place) => [entry, place]));

/** The value with every catalog entry in it replaced by a reference, so that it can be copied with `structuredClone` or `postMessage`. */
export function deltaToSend<T>(value: T): unknown {
  return replaced(value, new Map(), (each) => {
    const place = placeOf.get(each);
    return place === undefined ? undefined : { catalogEntry: place };
  });
}

/**
 * The value as it was before `deltaToSend`, with the catalog's own entries back in place of the references.
 * `strings` holds the strings received so far, each once, and every string of the value is taken from it, or added to it.
 */
export function deltaReceived<T>(
  sent: unknown,
  strings: Map<string, string>,
): T {
  return replaced(
    sent,
    new Map(),
    (each) => (isReference(each) ? entries[each.catalogEntry] : undefined),
    strings,
  ) as T;
}

function isReference(value: object): value is Reference {
  return typeof (value as Partial<Reference>).catalogEntry === "number";
}

/**
 * A copy of the value with each object that `substitute` gives a replacement for replaced.
 * An object met more than once is copied once, so that what is shared stays shared, and so is a string where `strings` is given.
 */
function replaced<T>(
  value: T,
  copies: Map<object, unknown>,
  substitute: (value: object) => object | undefined,
  strings?: Map<string, string>,
): unknown {
  if (typeof value === "string" && strings !== undefined)
    return keptOnce(strings, value);
  if (typeof value !== "object" || value === null) return value;
  const known = copies.get(value);
  if (known !== undefined) return known;
  const copy =
    substitute(value) ??
    copied(value, (each) => replaced(each, copies, substitute, strings));
  copies.set(value, copy);
  return copy;
}

function keptOnce(strings: Map<string, string>, value: string): string {
  const kept = strings.get(value);
  if (kept !== undefined) return kept;
  strings.set(value, value);
  return value;
}

function copied(value: object, copy: (each: unknown) => unknown): unknown {
  if (Array.isArray(value)) return value.map(copy);
  if (value instanceof Map)
    return new Map([...value].map(([key, each]) => [copy(key), copy(each)]));
  if (value instanceof Set) return new Set([...value].map(copy));
  return Object.fromEntries(
    Object.entries(value).map(([key, each]) => [key, copy(each)]),
  );
}
