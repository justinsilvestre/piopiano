/**
 * What each hypothesis shown rests on, event by event, with the reverse: which hypotheses rest on a given one.
 * Each is kept from the event it was set at, so that it can be read as it stood after any event.
 */

import { VersionedMap } from "#state/harmonicAnalysis/engine/collections/versionedMap.ts";
import type { Entry } from "#state/harmonicAnalysis/record/analysisDelta.ts";

/** A hypothesis resting on another from one event until the event it stops, if it has. */
type Resting = { dependentId: string; from: number; to: number | undefined };

export class RestingRecord {
  readonly #grounds = new VersionedMap<readonly string[]>();
  /** By the id of the hypothesis rested on. */
  readonly #dependents = new Map<string, Resting[]>();

  /** Records what the event changed, which must come after every event recorded so far. */
  record(event: number, changes: readonly Entry<readonly string[]>[]): void {
    for (const [id, grounds] of changes)
      this.#reindex(
        event,
        id,
        this.#grounds.valueAt(id, event) ?? [],
        grounds ?? [],
      );
    this.#grounds.record(
      event,
      changes.map(([id, grounds]) => [id, grounds]),
    );
  }

  groundIdsAt(id: string, event: number): readonly string[] {
    return this.#grounds.valueAt(id, event) ?? [];
  }

  /** The hypotheses resting on the given one after the event, in the order they came to rest on it. */
  dependentIdsAt(id: string, event: number): readonly string[] {
    const found = (this.#dependents.get(id) ?? []).flatMap((each) =>
      each.from <= event && (each.to === undefined || each.to > event)
        ? [each.dependentId]
        : [],
    );
    return [...new Set(found)];
  }

  #reindex(
    event: number,
    id: string,
    before: readonly string[],
    after: readonly string[],
  ): void {
    for (const ground of before) {
      if (after.includes(ground)) continue;
      ended(this.#dependents.get(ground) ?? [], id, event);
    }
    for (const ground of after) {
      if (before.includes(ground)) continue;
      const dependents = this.#dependents.get(ground) ?? [];
      dependents.push({ dependentId: id, from: event, to: undefined });
      this.#dependents.set(ground, dependents);
    }
  }
}

/** Ends the dependent's latest resting at the event. */
function ended(
  dependents: Resting[],
  dependentId: string,
  event: number,
): void {
  for (let index = dependents.length - 1; index >= 0; index--) {
    const each = dependents[index];
    if (each?.dependentId !== dependentId || each.to !== undefined) continue;
    each.to = event;
    return;
  }
}
