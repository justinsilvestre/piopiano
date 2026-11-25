/** A read-only view of a versioned map as it stood after one event (see `versionedMap.ts`), and how to tell which keys changed between two maps. */
import type { VersionedMap } from "#state/harmonicAnalysis/engine/collections/versionedMap.ts";

/** The keys whose values differ between the two maps, from the record where it can tell. */
export function keysChanged<V>(
  before: ReadonlyMap<string, V> | undefined,
  after: ReadonlyMap<string, V>,
): Iterable<string> {
  return after instanceof MapAsOf
    ? after.keysChangedSince(before)
    : keysChangedBetween(before ?? new Map(), after);
}

function keysChangedBetween<V>(
  before: ReadonlyMap<string, V>,
  after: ReadonlyMap<string, V>,
): readonly string[] {
  const changed = [...after].flatMap(([key, value]) =>
    before.get(key) === value ? [] : [key],
  );
  for (const key of before.keys()) if (!after.has(key)) changed.push(key);
  return changed;
}

/** A read-only view of a versioned map as it stood after one event. */
export class MapAsOf<V> extends Map<string, V> {
  readonly #versioned: VersionedMap<V>;
  readonly #event: number;

  constructor(versioned: VersionedMap<V>, event: number) {
    super();
    this.#versioned = versioned;
    this.#event = event;
  }

  /**
   * The keys whose values differ from those of the earlier map. Where that map is this record's view one event before, the record says;
   * otherwise every key of both is compared.
   */
  keysChangedSince(
    earlier: ReadonlyMap<string, V> | undefined,
  ): Iterable<string> {
    if (
      earlier instanceof MapAsOf &&
      earlier.#versioned === this.#versioned &&
      earlier.#event === this.#event - 1
    )
      return this.#versioned.changedAt(this.#event);
    return keysChangedBetween(earlier ?? new Map(), this);
  }

  /** The values the key held up to this view's event, each with the event it was set at, in order; `undefined` where it was removed. */
  history(key: string): readonly (readonly [number, V | undefined])[] {
    return this.#versioned
      .eventsSet(key)
      .filter((event) => event <= this.#event)
      .map((event) => [event, this.#versioned.valueAt(key, event)] as const);
  }

  override get size(): number {
    return this.#versioned.sizeAt(this.#event);
  }

  override get(key: string): V | undefined {
    return this.#versioned.valueAt(key, this.#event);
  }

  override has(key: string): boolean {
    return this.get(key) !== undefined;
  }

  override *entries(): MapIterator<[string, V]> {
    for (const key of this.#versioned.keysAppearedBy(this.#event)) {
      const value = this.get(key);
      if (value !== undefined) yield [key, value];
    }
  }

  override [Symbol.iterator](): MapIterator<[string, V]> {
    return this.entries();
  }

  /**
   * The values that pass the test, in the map's order, read only from the keys of which some value ever passed it,
   * which spares going through every key of a large record for one kind of value.
   */
  *valuesPassing(test: (value: V) => boolean): Generator<V> {
    for (const key of this.#versioned.keysEverPassingBy(test, this.#event)) {
      const value = this.get(key);
      if (value !== undefined && test(value)) yield value;
    }
  }

  override *keys(): MapIterator<string> {
    for (const [key] of this.entries()) yield key;
  }

  override *values(): MapIterator<V> {
    for (const [, value] of this.entries()) yield value;
  }

  override forEach(
    action: (value: V, key: string, map: Map<string, V>) => void,
  ): void {
    for (const [key, value] of this.entries()) action(value, key, this);
  }

  override set(): this {
    throw new Error("A map as of an event cannot be changed.");
  }

  override delete(): boolean {
    throw new Error("A map as of an event cannot be changed.");
  }

  override clear(): void {
    throw new Error("A map as of an event cannot be changed.");
  }
}
