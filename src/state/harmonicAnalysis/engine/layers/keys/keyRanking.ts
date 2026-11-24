/**
 * The ranking of key hypotheses, read from the key search: the best labelling of the segments as a path of key hypotheses,
 * and for every other key hypothesis how far behind it falls, overall and at each place in its span.
 * What lies before the window is kept as it stood when the window left it.
 */
import type {
  Alternative,
  Ranking,
  Segment,
  ShortfallRun,
} from "#state/harmonicAnalysis/analysis.ts";
import type { Detour } from "#state/harmonicAnalysis/detour.ts";
import { KEY_COUNT } from "#state/harmonicAnalysis/engine/layers/keys/keyProfiles.ts";
import type {
  KeyRun,
  SegmentPlaces,
} from "#state/harmonicAnalysis/engine/layers/keys/keyRuns.ts";
import {
  KEY_MARGIN,
  type KeySearch,
  keysThrough,
  preferredKeyAt,
} from "#state/harmonicAnalysis/engine/layers/keys/keySearch.ts";
import {
  clippedBefore,
  detourAfter,
  joinedPaths,
} from "#state/harmonicAnalysis/engine/ranking/settledPath.ts";

/** A run with the id of the key hypothesis it gives. */
export type NamedRun = Readonly<{ id: string; run: KeyRun }>;

/** What the ranking of keys keeps from one event to the next. */
export type KeptKeyRanking = Readonly<{
  /** The best path before the segments weighed at the next step. */
  best: readonly Segment[];
  /** The hypotheses off the best path whose runs ended before the window. */
  alternatives: readonly Alternative[];
  /** The shortfalls by place of the hypotheses whose runs ended before the window. */
  places: ReadonlyMap<string, readonly ShortfallRun[]>;
  /** The detours of the hypotheses off the best path at the last event, for a run that ends before the segments weighed next. */
  detours: ReadonlyMap<string, Detour>;
}>;

export const noKeyRanking: KeptKeyRanking = {
  best: [],
  alternatives: [],
  places: new Map(),
  detours: new Map(),
};

/** The ranking of keys at the step, from the runs that meet the segments weighed, and what it keeps for the next step. */
export function keyRankingOf(
  search: KeySearch,
  named: readonly NamedRun[],
  kept: KeptKeyRanking,
  places: SegmentPlaces,
): Readonly<{ ranking: Ranking; kept: KeptKeyRanking }> {
  const pathOf = pathFinder(search, named, places);
  const windowBest = pathOf(preferredKeysOf(search));
  const best = joinedPaths(kept.best, windowBest);
  const detourOf = ({ id, run }: NamedRun) =>
    run.leastWeighed === undefined
      ? (kept.detours.get(id) ?? detourAfter(kept.best, windowBest, windowBest))
      : detourAfter(
          kept.best,
          windowBest,
          pathOf(keysThrough(search, run.leastWeighed, run.key)),
        );
  const alternatives = named.flatMap((each) =>
    each.run.isTaken || each.run.least === Infinity
      ? []
      : [{ id: each.id, shortfall: each.run.least, detour: detourOf(each) }],
  );
  const window = search.state.frozenCount;
  const frozen = named.filter(({ run }) => run.last < window);
  const frozenIds = new Set(frozen.map((each) => each.id));
  return {
    ranking: {
      best,
      alternatives: [...kept.alternatives, ...alternatives].sort(
        (one, other) => one.shortfall - other.shortfall,
      ),
      margin: KEY_MARGIN,
      shortfallsByPlace: withPlaces(kept.places, named),
    },
    kept: {
      best: clippedBefore(best, places.firstEventOf(window)),
      alternatives: [
        ...kept.alternatives,
        ...alternatives.filter((each) => frozenIds.has(each.id)),
      ],
      places:
        frozen.length === 0 ? kept.places : withPlaces(kept.places, frozen),
      detours: new Map(alternatives.map((each) => [each.id, each.detour])),
    },
  };
}

function withPlaces(
  places: ReadonlyMap<string, readonly ShortfallRun[]>,
  named: readonly NamedRun[],
): ReadonlyMap<string, readonly ShortfallRun[]> {
  return new Map([
    ...places,
    ...named.map(({ id, run }) => [id, run.places] as const),
  ]);
}

/** The preferred key of each segment weighed at the step. */
function preferredKeysOf(search: KeySearch): Int8Array {
  const first = search.tracedFrom;
  return Int8Array.from({ length: search.segmentCount - first }, (_, at) =>
    preferredKeyAt(search, first + at),
  );
}

/**
 * Finds the path of key hypotheses that a labelling of the segments weighed at the step gives, from the key of each segment.
 * Segments with no event in them are passed over.
 */
function pathFinder(
  search: KeySearch,
  named: readonly NamedRun[],
  places: SegmentPlaces,
): (keys: Int8Array) => readonly Segment[] {
  const first = search.tracedFrom;
  const ids: (string | undefined)[] = [];
  for (const { id, run } of named)
    for (let at = Math.max(run.first, first); at <= run.last; at++)
      ids[(at - first) * KEY_COUNT + run.key] = id;
  return (keys) => {
    const path: Segment[] = [];
    keys.forEach((key, at) => {
      const id = ids[at * KEY_COUNT + key];
      const from = places.firstEventOf(first + at);
      const to = Math.min(
        places.firstEventOf(first + at + 1),
        places.latestEvent + 1,
      );
      if (id === undefined || from >= to) return;
      const previous = path.at(-1);
      if (previous?.id === id && previous.to === from)
        path[path.length - 1] = { ...previous, to };
      else path.push({ id, from, to });
    });
    return path;
  };
}
