/**
 * The stretches of segments over which each key is offered: where the best labelling with the key there
 * falls behind the best labelling of all by no more than the margin.
 * A run that goes on into the window from before it keeps what it had over the segments the window has passed.
 */
import type { ShortfallRun } from "#state/harmonicAnalysis/analysis.ts";
import { KEY_COUNT } from "#state/harmonicAnalysis/engine/keyProfiles.ts";
import {
  type KeySearch,
  preferredKeyAt,
  shortfallAt,
} from "#state/harmonicAnalysis/engine/keySearch.ts";

/** How far behind the best labelling a key may fall at a segment and still be offered there. It matches the number of keys the engine held at a time before. */
export const KEY_MARGIN = 8;

/** A shortfall this little past the margin is at the margin, since the shortfalls are kept to single precision. */
const TOLERANCE = 1e-4;

/** Where the events of the segments heard so far lie. */
export type SegmentPlaces = Readonly<{
  /** The first event at or after the segment's start. */
  firstEventOf: (segment: number) => number;
  latestEvent: number;
}>;

/** A maximal stretch of segments over which one key is offered. */
export type KeyRun = Readonly<{
  key: number;
  first: number;
  last: number;
  /** The least shortfall over the segments of the run that hold an event. */
  least: number;
  /** The segment weighed at this step where the run falls least behind, if it reaches one. */
  leastWeighed: number | undefined;
  /** Whether the best labelling takes the key at a segment of the run that holds an event. */
  isTaken: boolean;
  /**
   * Where the best labelling first takes the key in the run: "Start" at the passage's first segment,
   * otherwise the key it takes at the segment before. Undefined while it has not taken the key.
   */
  enteredFrom: number | "Start" | undefined;
  /** The run's shortfall at its events, equal neighbours merged. */
  places: readonly ShortfallRun[];
}>;

export type KeyRuns = Readonly<{
  /** The runs that meet the segments weighed at this step, key by key. */
  runs: readonly KeyRun[];
  /** For each key, the run that goes on into the window from before it, as it stands over the segments before the window, if any. */
  crossing: readonly (KeyRun | undefined)[];
}>;

type Building = {
  -readonly [Field in keyof KeyRun]: KeyRun[Field];
} & { places: ShortfallRun[]; leastWeighedShortfall: number };

/** The runs of every key over the segments weighed at this step, from the runs that went on into the window at the step before. */
export function keyRunsOf(
  search: KeySearch,
  crossingBefore: readonly (KeyRun | undefined)[],
  places: SegmentPlaces,
): KeyRuns {
  const ofKeys = Array.from({ length: KEY_COUNT }, (_, key) =>
    runsOfKey(search, key, crossingBefore[key], places),
  );
  return {
    runs: ofKeys.flatMap((each) => each.runs),
    crossing: ofKeys.map((each) => each.crossing),
  };
}

function runsOfKey(
  search: KeySearch,
  key: number,
  before: KeyRun | undefined,
  places: SegmentPlaces,
): Readonly<{ runs: readonly KeyRun[]; crossing: KeyRun | undefined }> {
  const window = search.state.frozenCount;
  const runs: KeyRun[] = [];
  let run = before === undefined ? undefined : continued(before);
  let crossing = before;
  for (
    let segment = search.tracedFrom;
    segment < search.segmentCount;
    segment++
  ) {
    if (shortfallOf(search, segment, key) <= KEY_MARGIN + TOLERANCE) {
      run ??= started(key, segment);
      extended(run, search, segment, places);
    } else if (run !== undefined) {
      runs.push(run);
      run = undefined;
    }
    if (segment === window - 1)
      crossing = run === undefined ? undefined : continued(run);
    if (segment === window && (run === undefined || run.first >= window))
      crossing = undefined;
  }
  if (run !== undefined) runs.push(run);
  return { runs, crossing };
}

function started(key: number, segment: number): Building {
  return {
    key,
    first: segment,
    last: segment,
    least: Infinity,
    leastWeighed: undefined,
    leastWeighedShortfall: Infinity,
    isTaken: false,
    enteredFrom: undefined,
    places: [],
  };
}

/** A copy of the run to go on building, with no segment weighed yet. */
function continued(run: KeyRun): Building {
  return {
    ...run,
    leastWeighed: undefined,
    leastWeighedShortfall: Infinity,
    places: [...run.places],
  };
}

/** The key's shortfall at the segment, rounded so that sums which differ only in their last digits come out equal. */
function shortfallOf(search: KeySearch, segment: number, key: number): number {
  return Math.max(0, Math.round(shortfallAt(search, segment, key) * 1e6) / 1e6);
}

/** Adds the segment to the run. A segment with no event in it adds only to the run's length. */
function extended(
  run: Building,
  search: KeySearch,
  segment: number,
  places: SegmentPlaces,
): void {
  run.last = segment;
  run.enteredFrom ??= entryAt(search, segment, run.key);
  const from = places.firstEventOf(segment);
  const to = Math.min(places.firstEventOf(segment + 1), places.latestEvent + 1);
  if (from >= to) return;
  const shortfall = shortfallOf(search, segment, run.key);
  run.isTaken ||= preferredKeyAt(search, segment) === run.key;
  run.least = Math.min(run.least, shortfall);
  if (shortfall < run.leastWeighedShortfall) {
    run.leastWeighed = segment;
    run.leastWeighedShortfall = shortfall;
  }
  const previous = run.places.at(-1);
  if (
    previous !== undefined &&
    previous.to === from &&
    Math.abs(previous.shortfall - shortfall) <= TOLERANCE
  )
    run.places[run.places.length - 1] = { ...previous, to };
  else run.places.push({ from, to, shortfall });
}

/** Where the best labelling enters the key at the segment, if it takes the key there. */
function entryAt(
  search: KeySearch,
  segment: number,
  key: number,
): number | "Start" | undefined {
  if (preferredKeyAt(search, segment) !== key) return undefined;
  return segment === 0 ? "Start" : preferredKeyAt(search, segment - 1);
}
