/**
 * What the search for rivals in `numeralRivalRecord.ts` reads about the engine's hypotheses over one range of events,
 * each part worked out once for all the hypotheses asked about over that range.
 */

import type { VersionedMap } from "#state/harmonicAnalysis/engine/collections/versionedMap.ts";
import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  type Rivalry,
  rivalryAmong,
} from "#state/harmonicAnalysis/engine/ranking/rivalIndex.ts";

/** What changed what each hypothesis rests on: the events at which it did, and every id it has rested on. */
export type Groundings = Readonly<{
  regroundings: ReadonlyMap<string, readonly number[]>;
  groundsEver: ReadonlyMap<string, ReadonlySet<string>>;
}>;

export class RivalWindow {
  readonly from: number;
  readonly to: number;
  readonly #hypotheses: VersionedMap<Hypothesis>;
  readonly #groundings: Groundings;
  readonly #changes = new Map<string, readonly number[]>();
  readonly #grounds = new Map<string, ReadonlySet<string>>();
  readonly #regroundings = new Map<string, readonly number[]>();
  readonly #rivalries: Map<number, Rivalry>;

  /** A window over the events from `from` to `to`, both included, keeping what rivals are found among after each event in `rivalries`. */
  constructor(
    hypotheses: VersionedMap<Hypothesis>,
    groundings: Groundings,
    [from, to]: readonly [number, number],
    rivalries: Map<number, Rivalry>,
  ) {
    this.#hypotheses = hypotheses;
    this.#groundings = groundings;
    this.from = from;
    this.to = to;
    this.#rivalries = rivalries;
  }

  /**
   * The events of the window at which whether the two hypotheses compete can change: those at which either changed,
   * and, where one has ever rested on the other, directly or through others, those at which anything it rests on changed what it rests on.
   * At every other event of the window, the two compete or not as at the event before.
   */
  eventsBearingOn(id: string, other: string): readonly number[] {
    const events = [...this.#changesOf(id), ...this.#changesOf(other)];
    if (this.#groundsOf(id).has(other)) events.push(...this.#regrounded(id));
    if (this.#groundsOf(other).has(id)) events.push(...this.#regrounded(other));
    return events.sort((first, second) => first - second);
  }

  /** What rivals are found among after the event, for weighing two hypotheses at a time. */
  rivalryAt(event: number): Rivalry {
    const known = this.#rivalries.get(event);
    if (known !== undefined) return known;
    const rivalry = rivalryAmong(this.#hypotheses.asOf(event), NOTHING_SORTED);
    this.#rivalries.set(event, rivalry);
    return rivalry;
  }

  #changesOf(id: string): readonly number[] {
    return kept(this.#changes, id, () =>
      this.#within(this.#hypotheses.eventsSet(id)),
    );
  }

  /** Every id the hypothesis has rested on at any event, directly or through others. */
  #groundsOf(id: string): ReadonlySet<string> {
    return kept(this.#grounds, id, () => {
      const grounds = new Set<string>();
      const pending = [id];
      for (let each = pending.pop(); each !== undefined; each = pending.pop())
        for (const ground of this.#groundings.groundsEver.get(each) ?? [])
          if (!grounds.has(ground)) {
            grounds.add(ground);
            pending.push(ground);
          }
      return grounds;
    });
  }

  /** The events of the window at which anything the hypothesis has rested on changed what it rests on. */
  #regrounded(id: string): readonly number[] {
    return kept(this.#regroundings, id, () =>
      [...this.#groundsOf(id)].flatMap((ground) =>
        this.#within(this.#groundings.regroundings.get(ground) ?? []),
      ),
    );
  }

  /** The events of the list, which is in order, that fall in the window. */
  #within(events: readonly number[]): readonly number[] {
    const first = firstFrom(events, this.from);
    let end = first;
    while (end < events.length && (events[end] ?? 0) <= this.to) end++;
    return events.slice(first, end);
  }
}

/** The rivalry needs no hypotheses sorted, since the rivals of the Function layer are weighed one pair at a time. */
const NOTHING_SORTED = { liveByLayer: new Map(), embellishmentsOf: () => [] };

function kept<V>(values: Map<string, V>, id: string, workOut: () => V): V {
  const known = values.get(id);
  if (known !== undefined) return known;
  const value = workOut();
  values.set(id, value);
  return value;
}

/** The index of the first event of the ordered list at or after the one given. */
function firstFrom(events: readonly number[], event: number): number {
  let low = 0;
  let high = events.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if ((events[middle] ?? 0) < event) low = middle + 1;
    else high = middle;
  }
  return low;
}
