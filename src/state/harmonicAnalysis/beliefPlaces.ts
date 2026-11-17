/**
 * Where in the passage each hypothesis has lain, so that the hypotheses over one stretch can be found without going through all of them.
 * Each part of the passage keeps every hypothesis whose span has reached into it at any event, so a part may keep a hypothesis that has since moved away:
 * what is found is to be checked against the hypothesis's span as it stands.
 */
import type { Hypothesis, Span } from "#state/harmonicAnalysis/analysis.ts";

/** How much of the passage each part covers, in whole notes. */
const PART_LENGTH = 1;

export type Places = {
  /** For each part of the passage, the hypotheses whose span has reached into it. */
  parts: Set<string>[];
  /** The hypotheses whose span has no end yet, which reach as far as the passage has been heard. */
  open: Set<string>;
  /** The hypotheses with no span of their own or of another, which cover the whole passage. */
  everywhere: Set<string>;
  /** For each hypothesis, those that share its span. */
  sharers: Map<string, Set<string>>;
  /** The place of each hypothesis in the order they were first placed. */
  orderOf: Map<string, number>;
  /** The last part the open hypotheses have been placed in. */
  partReached: number;
};

export function emptyPlaces(): Places {
  return {
    parts: [],
    open: new Set(),
    everywhere: new Set(),
    sharers: new Map(),
    orderOf: new Map(),
    partReached: -1,
  };
}

/** Places a hypothesis by its own span after an event, given how far the passage has been heard by then. */
export function placed(
  places: Places,
  hypothesis: Hypothesis,
  span: Span | undefined,
  heard: number,
): void {
  const { id } = hypothesis;
  if (!places.orderOf.has(id)) places.orderOf.set(id, places.orderOf.size);
  if (span === undefined) {
    const shared = hypothesis.sharesSpanWith;
    if (shared === undefined) places.everywhere.add(id);
    else setIn(places.sharers, shared).add(id);
    return;
  }
  if (span.end === undefined) places.open.add(id);
  else places.open.delete(id);
  const reach = Math.max(span.end ?? heard, span.start);
  for (let part = partOf(span.start); part <= partOf(reach); part++)
    partAt(places, part).add(id);
}

/** Places the hypotheses still going on in every part up to the time the passage has been heard to. */
export function placedUpTo(places: Places, heard: number): void {
  const reached = partOf(heard);
  for (let part = places.partReached + 1; part <= reached; part++)
    for (const id of places.open) partAt(places, part).add(id);
  places.partReached = Math.max(places.partReached, reached);
}

/** The hypotheses placed in the parts from the one holding `from` to the one holding `to`, with those that share their spans. */
export function idsPlacedWithin(
  places: Places,
  from: number,
  to: number,
): ReadonlySet<string> {
  const ids = new Set(places.everywhere);
  for (let part = partOf(from); part <= partOf(to); part++)
    for (const id of places.parts[part] ?? []) ids.add(id);
  for (const id of [...ids])
    for (const sharer of places.sharers.get(id) ?? []) ids.add(sharer);
  return ids;
}

function partOf(time: number): number {
  return Math.max(0, Math.floor(time / PART_LENGTH));
}

function partAt(places: Places, part: number): Set<string> {
  const found = places.parts[part];
  if (found !== undefined) return found;
  const created = new Set<string>();
  places.parts[part] = created;
  return created;
}

function setIn(sets: Map<string, Set<string>>, key: string): Set<string> {
  const found = sets.get(key);
  if (found !== undefined) return found;
  const created = new Set<string>();
  sets.set(key, created);
  return created;
}
