/**
 * How the keys stood at the places the music has left behind the start of the engine's hindsight, kept as they stood when the music passed the horizon.
 * A key's standing at such a place is final: its shortfall there, the stretches over which it was held offered, and, for a key that ended there, how it ranked.
 * Keys are judged by how long the music stays in them and by the cadences that confirm them (Kostka, Payne & Almén, p. 299; Burstein & Straus, p. 248).
 * Neither book sets a limit on how long after a change of key its cadence may come. The limit here is the engine's hindsight, which applies to every layer:
 * a cadence heard later can still confirm a change of key that began within the hindsight, but no longer one that began before it.
 */
import type {
  Alternative,
  ShortfallRun,
} from "#state/harmonicAnalysis/analysis.ts";

/** Shortfalls this close are the same, since sums of fractions may differ in their last digits. */
const TOLERANCE = 1e-9;

/** A stretch of events, from `from` up to `to`. */
type Stretch = Readonly<{ from: number; to: number }>;

/** The keys' places before an event, by key id, with the keys that ended before it and were ranked off the best path. */
export type SettledKeyPlaces = Readonly<{
  runs: ReadonlyMap<string, readonly ShortfallRun[]>;
  held: ReadonlyMap<string, readonly Stretch[]>;
  alternatives: readonly Alternative[];
}>;

export const noSettledKeyPlaces: SettledKeyPlaces = {
  runs: new Map(),
  held: new Map(),
  alternatives: [],
};

/** The places kept before the event, followed by those worked out from it on. */
export function joinedKeyPlaces(
  settled: SettledKeyPlaces,
  window: Omit<SettledKeyPlaces, "alternatives">,
  event: number,
): Omit<SettledKeyPlaces, "alternatives"> {
  return {
    runs: joinedById(settled.runs, from(window.runs, event), (last, next) =>
      Math.abs(last.shortfall - next.shortfall) <= TOLERANCE
        ? {
            ...last,
            to: next.to,
            shortfall: Math.min(last.shortfall, next.shortfall),
          }
        : undefined,
    ),
    held: joinedById(settled.held, from(window.held, event), (last, next) => ({
      ...last,
      to: next.to,
    })),
  };
}

/** The places before the event, kept from the joined places, with the alternatives of the keys that ended by then. */
export function settledKeyPlacesBefore(
  places: Omit<SettledKeyPlaces, "alternatives">,
  alternatives: readonly Alternative[],
  hasEndedBy: (id: string) => boolean,
  event: number,
): SettledKeyPlaces {
  return {
    runs: before(places.runs, event),
    held: before(places.held, event),
    alternatives: alternatives.filter((each) => hasEndedBy(each.id)),
  };
}

/** The key's shortfall at the event as kept, if a run kept covers it. */
export function settledShortfallAt(
  settled: SettledKeyPlaces,
  id: string,
  event: number,
): number | undefined {
  return settled.runs
    .get(id)
    ?.find((each) => each.from <= event && event < each.to)?.shortfall;
}

/**
 * The lists of the first map followed by those of the second, by id.
 * Where a list of the first ends where one of the second begins, the two stretches that meet are made one where `merged` gives one.
 */
/** The least shortfall of the key's runs kept, or infinitely much where none is kept. */
export function settledLeastShortfall(
  settled: SettledKeyPlaces,
  id: string,
): number {
  return Math.min(
    ...(settled.runs.get(id) ?? []).map((each) => each.shortfall),
  );
}

function joinedById<T extends Stretch>(
  first: ReadonlyMap<string, readonly T[]>,
  second: ReadonlyMap<string, readonly T[]>,
  merged: (last: T, next: T) => T | undefined,
): ReadonlyMap<string, readonly T[]> {
  const joined = new Map(first);
  for (const [id, list] of second) {
    const earlier = first.get(id) ?? [];
    const last = earlier.at(-1);
    const [next, ...rest] = list;
    const one =
      last !== undefined && next !== undefined && last.to === next.from
        ? merged(last, next)
        : undefined;
    joined.set(
      id,
      one === undefined
        ? [...earlier, ...list]
        : [...earlier.slice(0, -1), one, ...rest],
    );
  }
  return joined;
}

/** The stretches from the event on, the one across it cut there. */
function from<T extends Stretch>(
  byId: ReadonlyMap<string, readonly T[]>,
  event: number,
): ReadonlyMap<string, readonly T[]> {
  return mapped(
    byId,
    (each) =>
      each.to <= event
        ? []
        : [each.from < event ? { ...each, from: event } : each],
    true,
  );
}

/** The stretches before the event, the one across it cut there. */
function before<T extends Stretch>(
  byId: ReadonlyMap<string, readonly T[]>,
  event: number,
): ReadonlyMap<string, readonly T[]> {
  return mapped(
    byId,
    (each) =>
      each.from >= event
        ? []
        : [each.to > event ? { ...each, to: event } : each],
    false,
  );
}

function mapped<T>(
  byId: ReadonlyMap<string, readonly T[]>,
  cut: (each: T) => readonly T[],
  keepsEmpty: boolean,
): ReadonlyMap<string, readonly T[]> {
  const found = new Map<string, readonly T[]>();
  for (const [id, list] of byId) {
    const kept = list.flatMap(cut);
    if (keepsEmpty || kept.length > 0) found.set(id, kept);
  }
  return found;
}
