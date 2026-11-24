/**
 * A map that a copy shares most of with the map it was made from, so that copying it costs about as much as what changed since the last few copies.
 * Changing a copy never changes the map it was made from, nor the other way round.
 */
export class LayeredMap<V> {
  /** Entries shared with other copies, never changed once shared. */
  readonly #base: ReadonlyMap<string, V>;
  /** Entries set since the base was made, which override it. */
  readonly #own: Map<string, V>;

  /** A copy of the given map, or an empty map. */
  constructor(from?: LayeredMap<V>) {
    if (from === undefined) {
      this.#base = new Map();
      this.#own = new Map();
      return;
    }
    // The entries set since the base was made are copied, until there are enough of them to make a new base from both.
    const isOwnLarge = from.#own.size * FLATTEN_AT > from.#base.size;
    this.#base = isOwnLarge
      ? new Map([...from.#base, ...from.#own])
      : from.#base;
    this.#own = isOwnLarge ? new Map() : new Map(from.#own);
  }

  get(key: string): V | undefined {
    return this.#own.get(key) ?? this.#base.get(key);
  }

  set(key: string, value: V): void {
    this.#own.set(key, value);
  }
}

/** The entries set since the base was made are joined with it once they number more than this share of it. */
const FLATTEN_AT = 4;
