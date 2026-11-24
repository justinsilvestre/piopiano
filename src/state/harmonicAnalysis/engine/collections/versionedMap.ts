/**
 * A map recorded event by event, which keeps each value once, from the event it was set at, rather than a copy of the whole map per event.
 * Each event's map can be read back as it stood after that event.
 */

import { MapAsOf } from "#state/harmonicAnalysis/engine/collections/mapAsOf.ts";

type Versions<V> = { events: number[]; values: (V | undefined)[] };

export class VersionedMap<V> {
  readonly #versions = new Map<string, Versions<V>>();
  /** The keys in the order they first appeared, with the event at which each did. */
  readonly #keys: string[] = [];
  readonly #firstEvents: number[] = [];
  readonly #sizes: number[] = [];
  readonly #changed: (readonly string[])[] = [];

  /**
   * Records the map as it stands after the event, which must come after every event recorded so far.
   * Where only some keys can have changed, naming them saves comparing every key. Values are compared by identity.
   */
  recordMap(
    event: number,
    after: ReadonlyMap<string, V>,
    candidates: Iterable<string> = this.#keysPresentOr(after),
  ): void {
    const changes: [string, V | undefined][] = [];
    for (const key of candidates) changes.push([key, after.get(key)]);
    this.record(event, changes);
  }

  /** Records the values the event gave the keys, `undefined` for a key it removed; a value the key already holds is no change. */
  record(event: number, changes: Iterable<[string, V | undefined]>): void {
    const changed: string[] = [];
    let size = this.#sizes[this.#sizes.length - 1] ?? 0;
    for (const [key, value] of changes) {
      const latest = this.#latest(key);
      if (value === latest) continue;
      size += (value === undefined ? 0 : 1) - (latest === undefined ? 0 : 1);
      this.#add(key, event, value);
      changed.push(key);
    }
    this.#changed[event] = changed;
    this.#sizes[event] = size;
  }

  /** The map as it stood after the event. */
  asOf(event: number): ReadonlyMap<string, V> {
    return new MapAsOf(this, event);
  }

  /** The keys whose value the event set, changed, or removed. */
  changedAt(event: number): readonly string[] {
    return this.#changed[event] ?? [];
  }

  valueAt(key: string, event: number): V | undefined {
    const versions = this.#versions.get(key);
    if (versions === undefined) return undefined;
    const { events, values } = versions;
    let low = 0;
    let high = events.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if ((events[middle] ?? 0) <= event) low = middle + 1;
      else high = middle;
    }
    return low === 0 ? undefined : values[low - 1];
  }

  /** The events at which the key's value was set, changed, or removed, in order. */
  eventsSet(key: string): readonly number[] {
    return this.#versions.get(key)?.events ?? [];
  }

  /** The size after the event: that of the latest event recorded by then. */
  sizeAt(event: number): number {
    return this.#sizes[event] ?? 0;
  }

  /** The keys that had appeared by the event, in the order they first appeared, whether or not they still hold a value. */
  *keysAppearedBy(event: number): Generator<string> {
    for (let index = 0; index < this.#keys.length; index++) {
      if ((this.#firstEvents[index] ?? 0) > event) return;
      yield this.#keys[index] as string;
    }
  }

  #latest(key: string): V | undefined {
    return this.#versions.get(key)?.values.at(-1);
  }

  #add(key: string, event: number, value: V | undefined): void {
    const versions = this.#versions.get(key);
    if (versions !== undefined) {
      versions.events.push(event);
      versions.values.push(value);
      return;
    }
    this.#versions.set(key, { events: [event], values: [value] });
    this.#keys.push(key);
    this.#firstEvents.push(event);
  }

  /** The keys of the map, then those that held a value before and may have been removed. */
  #keysPresentOr(after: ReadonlyMap<string, V>): Iterable<string> {
    const removed = this.#keys.filter(
      (key) => this.#latest(key) !== undefined && !after.has(key),
    );
    return [...after.keys(), ...removed];
  }
}
