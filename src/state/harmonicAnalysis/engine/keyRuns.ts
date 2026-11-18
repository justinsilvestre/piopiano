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

/**
 * How many keys are offered at a segment at most, besides the key the best labelling held at the segment before, and those tied with the last.
 * Listeners in Krumhansl and Kessler's study of modulation held three things at once: the key established, which persists;
 * a close new key, which rises as soon as a chord unique to it sounds; and the latest chord's own pull toward a key
 * (Krumhansl and Kessler, "Tracing the Dynamic Changes in Perceived Tonal Organization", Psychological Review 89/4, 1982, pp. 357–359, 365–366).
 */
export const KEYS_HELD_AT_ONCE = 3;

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
  const isOffered = offeredFinder(search);
  const ofKeys = Array.from({ length: KEY_COUNT }, (_, key) =>
    runsOfKey(search, key, crossingBefore[key], { places, isOffered }),
  );
  return {
    runs: ofKeys.flatMap((each) => each.runs),
    crossing: ofKeys.map((each) => each.crossing),
  };
}

/**
 * Whether a key is offered at a segment weighed at this step: it falls behind the best labelling by no more than the margin,
 * and at the latest segment, it is also among the keys that fall least behind there, or the key the best labelling held at the segment before.
 * The latest segment is the one no later music bears on yet, where nearly every key that fits its few notes would otherwise be offered.
 */
function offeredFinder(
  search: KeySearch,
): (segment: number, key: number) => boolean {
  const cutoffs = new Map<number, number>();
  const cutoffAt = (segment: number) => {
    const known = cutoffs.get(segment);
    if (known !== undefined) return known;
    const shortfalls = Array.from({ length: KEY_COUNT }, (_, key) =>
      shortfallOf(search, segment, key),
    ).sort((a, b) => a - b);
    const cutoff = Math.min(
      KEY_MARGIN + TOLERANCE,
      (shortfalls[KEYS_HELD_AT_ONCE - 1] ?? Infinity) + TOLERANCE,
    );
    cutoffs.set(segment, cutoff);
    return cutoff;
  };
  return (segment, key) => {
    const shortfall = shortfallOf(search, segment, key);
    if (shortfall > KEY_MARGIN + TOLERANCE) return false;
    if (segment < search.segmentCount - 1) return true;
    return (
      shortfall <= cutoffAt(segment) ||
      (segment > 0 && preferredKeyAt(search, segment - 1) === key)
    );
  };
}

function runsOfKey(
  search: KeySearch,
  key: number,
  before: KeyRun | undefined,
  {
    places,
    isOffered,
  }: Readonly<{
    places: SegmentPlaces;
    isOffered: (segment: number, key: number) => boolean;
  }>,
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
    if (isOffered(segment, key)) {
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
