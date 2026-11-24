/**
 * The rivals of the hypotheses of the Function layer, the Roman numerals and the chords heard as embellishing them, worked out when asked.
 * The work on the passage does not send these pairs (see `analysisDelta.ts`), since they are far too many. Instead, the record keeps an index
 * of where in the passage each hypothesis of the layer has lain, and finds the rivals of one by the rule of `engine/ranking/rivalIndex.ts`,
 * from the engine's hypotheses as they stood after each event.
 */
import { equals } from "#core/equals.ts";
import type { VersionedMap } from "#state/harmonicAnalysis/engine/collections/versionedMap.ts";
import {
  type Hypothesis,
  isLive,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  isRivalOf,
  type Rivalry,
} from "#state/harmonicAnalysis/engine/ranking/rivalIndex.ts";
import { UNSENT_RIVALS_LAYER } from "#state/harmonicAnalysis/record/analysisDelta.ts";
import { RivalWindow } from "#state/harmonicAnalysis/record/numeralRivalWindow.ts";

/** How many events each part of the index covers. */
const PART_LENGTH = 16;
/** How many events the search for rivals takes at a time. */
const BLOCK_LENGTH = 64;
/** How many windows, and how many events' rivalries, are kept once worked out, enough for the blocks near where the work has got to. */
const WINDOWS_KEPT = 8;
const RIVALRIES_KEPT = 4 * BLOCK_LENGTH;

/** For one hypothesis, the event each rival was first found competing at, among the events up to `upTo`. */
type Found = { upTo: number; rivals: Map<string, number> };

export class NumeralRivalRecord {
  readonly #hypotheses: VersionedMap<Hypothesis>;
  /** For each part of the passage, the hypotheses of the layer whose span, while live, has reached into it. */
  readonly #parts: Set<string>[] = [];
  /** The hypotheses of the layer that are live and whose span has no end yet. */
  readonly #openIds = new Set<string>();
  /** For each hypothesis of any layer, the events at which what it rests on changed, and every id it has rested on. */
  readonly #regroundings = new Map<string, number[]>();
  readonly #groundsEver = new Map<string, Set<string>>();
  readonly #found = new Map<string, Found>();
  /** The windows made most recently, by the first event of their block, the latest last. */
  readonly #windows = new Map<number, RivalWindow>();
  readonly #rivalries = new Map<number, Rivalry>();
  #lastRecorded = -1;

  /** Reads the engine's hypotheses from the given map, which records each event before this record does. */
  constructor(hypotheses: VersionedMap<Hypothesis>) {
    this.#hypotheses = hypotheses;
  }

  /** Indexes the hypotheses the event changed. Events are recorded in order from the first. */
  record(event: number): void {
    this.#lastRecorded = event;
    for (const id of this.#hypotheses.changedAt(event)) {
      const after = this.#hypotheses.valueAt(id, event);
      this.#noteGrounds(id, event, after);
      if (after?.layer === UNSENT_RIVALS_LAYER) this.#place(after, event);
      else this.#openIds.delete(id);
    }
    if (event % PART_LENGTH === 0)
      for (const id of this.#openIds) this.#partAt(event).add(id);
  }

  /**
   * The hypotheses of the layer found competing with the given one by the event, by the rule of `engine/ranking/rivalIndex.ts`,
   * among those shown by then, in the order they were found. None for a hypothesis of another layer or not shown by then.
   */
  rivalIdsBy(
    id: string,
    event: number,
    isShownBy: (id: string, event: number) => boolean,
  ): readonly string[] {
    if (!this.#isOfLayer(id) || !isShownBy(id, event)) return [];
    const found = this.#foundUpTo(id, event);
    return [...found.rivals]
      .filter(([rival, at]) => at <= event && isShownBy(rival, event))
      .sort(([, first], [, second]) => first - second)
      .map(([rival]) => rival);
  }

  #noteGrounds(id: string, event: number, after: Hypothesis | undefined) {
    const before = this.#hypotheses.valueAt(id, event - 1);
    const restsOn = after?.restsOn ?? [];
    if (equals(restsOn, before?.restsOn ?? [])) return;
    listIn(this.#regroundings, id).push(event);
    const grounds = this.#groundsEver.get(id) ?? new Set();
    for (const ground of restsOn) grounds.add(ground);
    this.#groundsEver.set(id, grounds);
  }

  /** Indexes the hypothesis over the parts its span reaches after the event, while it is live. */
  #place(hypothesis: Hypothesis, event: number): void {
    const { id } = hypothesis;
    if (isLive(hypothesis) && hypothesis.end === undefined)
      this.#openIds.add(id);
    else this.#openIds.delete(id);
    if (!isLive(hypothesis)) return;
    const [from, to] = reachOf(hypothesis, event);
    for (let part = partOf(from); part <= partOf(to - 1); part++)
      this.#partAt(part * PART_LENGTH).add(id);
  }

  #partAt(event: number): Set<string> {
    const part = partOf(event);
    const found = this.#parts[part];
    if (found !== undefined) return found;
    const created = new Set<string>();
    this.#parts[part] = created;
    return created;
  }

  #isOfLayer(id: string): boolean {
    const first = this.#hypotheses.eventsSet(id)[0];
    if (first === undefined) return false;
    return this.#hypotheses.valueAt(id, first)?.layer === UNSENT_RIVALS_LAYER;
  }

  /**
   * What was found for the hypothesis, extended a block of events at a time to the end of the block holding the event given, or to the last event recorded,
   * so that asking again within the block finds nothing more to search.
   */
  #foundUpTo(id: string, event: number): Found {
    const found = this.#found.get(id) ?? {
      upTo: (this.#hypotheses.eventsSet(id)[0] ?? 0) - 1,
      rivals: new Map(),
    };
    this.#found.set(id, found);
    const to = Math.min(blockEndOf(event), this.#lastRecorded);
    while (found.upTo < to) {
      const window = this.#windowOver(found.upTo + 1, to);
      this.#search(id, found, window);
      found.upTo = window.to;
    }
    return found;
  }

  /** Adds to what was found for the hypothesis the rivals first found competing with it at the events of the window after those searched. */
  #search(id: string, found: Found, window: RivalWindow): void {
    for (const other of this.#candidatesOf(id, window)) {
      if (other === id || found.rivals.has(other)) continue;
      const at = window
        .eventsBearingOn(id, other)
        .find(
          (each) =>
            each > found.upTo && this.#competeAt(id, other, each, window),
        );
      if (at !== undefined) found.rivals.set(other, at);
    }
  }

  /**
   * The window over the block of events holding the first given, up to the second at most.
   * Every hypothesis asked about over the same block shares the window, and what rivals are found among after each event is kept for all of them.
   */
  #windowOver(from: number, to: number): RivalWindow {
    const start = from - (from % BLOCK_LENGTH);
    const end = Math.min(start + BLOCK_LENGTH - 1, to);
    const known = this.#windows.get(start);
    if (known?.to === end) return known;
    const groundings = {
      regroundings: this.#regroundings,
      groundsEver: this.#groundsEver,
    };
    const window = new RivalWindow(
      this.#hypotheses,
      groundings,
      [start, end],
      this.#rivalries,
    );
    this.#windows.delete(start);
    this.#windows.set(start, window);
    forgetOldest(this.#windows, WINDOWS_KEPT);
    forgetOldest(this.#rivalries, RIVALRIES_KEPT);
    return window;
  }

  /**
   * The hypotheses of the layer whose span may overlap the given one's at an event of the window:
   * those indexed over the parts the given one reaches while live at those events.
   */
  #candidatesOf(id: string, window: RivalWindow): ReadonlySet<string> {
    const { from, to } = window;
    const candidates = new Set<string>();
    const events = this.#hypotheses.eventsSet(id);
    events.forEach((set, index) => {
      const next = events[index + 1] ?? to + 1;
      if (next <= from || set > to) return;
      const hypothesis = this.#hypotheses.valueAt(id, set);
      if (hypothesis === undefined || !isLive(hypothesis)) return;
      const [start, end] = reachOf(hypothesis, Math.min(next - 1, to));
      for (let part = partOf(start); part <= partOf(end - 1); part++)
        for (const each of this.#parts[part] ?? []) candidates.add(each);
    });
    return candidates;
  }

  #competeAt(
    id: string,
    other: string,
    event: number,
    window: RivalWindow,
  ): boolean {
    const hypothesis = this.#hypotheses.valueAt(id, event);
    const rival = this.#hypotheses.valueAt(other, event);
    if (hypothesis === undefined || rival === undefined) return false;
    if (!isLive(hypothesis) || !isLive(rival)) return false;
    return isRivalOf(window.rivalryAt(event), hypothesis, rival);
  }
}

/**
 * The events the hypothesis's span covers after the event, as a range that includes at least its start.
 * A span with no end yet reaches the event, since every span starts at an event already heard.
 */
function reachOf(
  hypothesis: Hypothesis,
  event: number,
): readonly [number, number] {
  const { start, end } = hypothesis;
  const reach = end ?? Math.max(event, start) + 1;
  return [start, Math.max(reach, start + 1)];
}

function blockEndOf(event: number): number {
  return event - (event % BLOCK_LENGTH) + BLOCK_LENGTH - 1;
}

function partOf(event: number): number {
  return Math.floor(event / PART_LENGTH);
}

function listIn(lists: Map<string, number[]>, key: string): number[] {
  const found = lists.get(key);
  if (found !== undefined) return found;
  const created: number[] = [];
  lists.set(key, created);
  return created;
}

/** Forgets the entries first set until the map holds no more than the number given. */
function forgetOldest<K, V>(map: Map<K, V>, most: number): void {
  for (const key of map.keys()) {
    if (map.size <= most) return;
    map.delete(key);
  }
}
