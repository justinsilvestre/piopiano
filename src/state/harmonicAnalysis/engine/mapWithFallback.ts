/** A map whose own entries are listed, and which answers a lookup from another map where it has no entry of its own. */
export class MapWithFallback<V> extends Map<string, V> {
  readonly #fallback: ReadonlyMap<string, V>;

  constructor(own: ReadonlyMap<string, V>, fallback: ReadonlyMap<string, V>) {
    super(own);
    this.#fallback = fallback;
  }

  override get(key: string): V | undefined {
    return super.get(key) ?? this.#fallback.get(key);
  }

  override has(key: string): boolean {
    return super.has(key) || this.#fallback.has(key);
  }
}
