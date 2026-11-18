/** Pairs of ids that hold in both directions, as rivals do, each kept with the event it was found at. */
export class PairRecord {
  /** By id, the ids paired with it and the event each pair was found at, in the order they were found. */
  readonly #pairs = new Map<string, { ids: string[]; events: number[] }>();

  /** Records the pairs the event found, which must come after every event recorded so far. A pair found before is left as it was. */
  record(event: number, pairs: readonly (readonly [string, string])[]): void {
    for (const [first, second] of pairs) {
      this.#add(first, second, event);
      this.#add(second, first, event);
    }
  }

  /** The ids paired with the given one by the event. */
  idsBy(id: string, event: number): readonly string[] {
    const paired = this.#pairs.get(id);
    if (paired === undefined) return [];
    let count = paired.events.length;
    while (count > 0 && (paired.events[count - 1] ?? 0) > event) count--;
    return paired.ids.slice(0, count);
  }

  #add(id: string, other: string, event: number): void {
    const paired = this.#pairs.get(id) ?? { ids: [], events: [] };
    this.#pairs.set(id, paired);
    if (paired.ids.includes(other)) return;
    paired.ids.push(other);
    paired.events.push(event);
  }
}
