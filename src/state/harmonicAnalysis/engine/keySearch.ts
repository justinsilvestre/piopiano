/**
 * The best labelling of a passage's segments with keys, found by dynamic programming over the segments
 * (Temperley, The Cognition of Basic Musical Structures, p. 188), worked out again at each event over a window of recent segments.
 *
 * The search keeps, for every complete segment, the best score of a labelling ending there in each key, and the key it came from.
 * A segment is complete once an event in a later segment is heard, and these rows never change after that.
 * At each event only the segments from the window's first to the latest are weighed again, so the work per event does not grow with the piece.
 * A segment the window has passed keeps the preferred key and shortfalls it had when the window left it.
 */
import { KEY_COUNT } from "#state/harmonicAnalysis/engine/keyProfiles.ts";

/** Temperley's cost of a change of key between segments, for the Kostka–Payne excerpts (KPR 2, p. 187; pp. 190–191). */
export const CHANGE_PENALTY = 12;

/** The segments heard so far: how many there are, and each one's score for every key as heard now. */
export type SegmentScores = Readonly<{
  count: number;
  scoreOf: (segment: number) => Float64Array;
}>;

/**
 * What the search carries from one event to the next. Its lists only grow: a step writes past the counts it was given and never changes what lies before them,
 * so carrying the state costs nothing, and stepping twice from one state gives the same result.
 */
export type KeySearchState = Readonly<{
  forwardRows: Float64Array[];
  fromRows: Int8Array[];
  completeCount: number;
  frozenPreferred: number[];
  frozenShortfalls: Float32Array[];
  frozenCount: number;
}>;

/** The keys of every segment heard so far, as weighed at one event, and the state to carry to the next. */
export type KeySearch = Readonly<{
  state: KeySearchState;
  segmentCount: number;
  /** The preferred key and the 24 shortfalls of each segment from the window's first on. */
  windowPreferred: Int8Array;
  windowShortfalls: Float32Array;
}>;

export function newKeySearch(): KeySearchState {
  return {
    forwardRows: [],
    fromRows: [],
    completeCount: 0,
    frozenPreferred: [],
    frozenShortfalls: [],
    frozenCount: 0,
  };
}

/** The key index preferred at the segment: its key on the best labelling. */
export function preferredKeyAt(search: KeySearch, segment: number): number {
  const { frozenCount, frozenPreferred } = search.state;
  return segment < frozenCount
    ? (frozenPreferred[segment] ?? 0)
    : (search.windowPreferred[segment - frozenCount] ?? 0);
}

/** How far the best labelling that has the key at the segment falls short of the best labelling overall. */
export function shortfallAt(
  search: KeySearch,
  segment: number,
  key: number,
): number {
  const { frozenCount, frozenShortfalls } = search.state;
  return segment < frozenCount
    ? (frozenShortfalls[segment]?.[key] ?? Infinity)
    : (search.windowShortfalls[(segment - frozenCount) * KEY_COUNT + key] ??
        Infinity);
}

/**
 * Weighs the segments heard so far, from the window's first segment to the latest. The forward scores cover the whole passage,
 * so the shortfalls within the window are those of a search over every segment. Segments the window has passed since the last step are frozen.
 */
export function searchKeys(
  state: KeySearchState,
  segments: SegmentScores,
  windowStart: number,
  penalty = CHANGE_PENALTY,
): KeySearch {
  const last = segments.count - 1;
  if (last < 0) return emptySearch(state);
  const from = Math.min(state.frozenCount, last);
  const scores = Array.from({ length: last - from + 1 }, (_, at) =>
    segments.scoreOf(from + at),
  );
  for (let segment = state.completeCount; segment < last; segment++)
    keepForward(state, segment, scores[segment - from], penalty);
  const latest = forwardOf(state, last, scores.at(-1), penalty);
  const weighed = weighedFrom(
    state,
    from,
    backwardRows(scores, penalty),
    latest,
  );
  const frozenCount = Math.max(from, Math.min(windowStart, last));
  freeze(state, weighed, from, frozenCount);
  return {
    state: { ...state, completeCount: last, frozenCount },
    segmentCount: segments.count,
    windowPreferred: weighed.preferred.slice(frozenCount - from),
    windowShortfalls: weighed.shortfalls.slice(
      (frozenCount - from) * KEY_COUNT,
    ),
  };
}

type Forward = Readonly<{ row: Float64Array; from: Int8Array }>;

type Weighed = Readonly<{ preferred: Int8Array; shortfalls: Float32Array }>;

function emptySearch(state: KeySearchState): KeySearch {
  return {
    state,
    segmentCount: 0,
    windowPreferred: new Int8Array(0),
    windowShortfalls: new Float32Array(0),
  };
}

function keepForward(
  state: KeySearchState,
  segment: number,
  score: Float64Array | undefined,
  penalty: number,
): void {
  const { row, from } = forwardOf(state, segment, score, penalty);
  state.forwardRows[segment] = row;
  state.fromRows[segment] = from;
}

/** The best score of a labelling ending at the segment in each key, and the key at the segment before that it came from. */
function forwardOf(
  state: KeySearchState,
  segment: number,
  score: Float64Array | undefined,
  penalty: number,
): Forward {
  const row =
    score === undefined
      ? new Float64Array(KEY_COUNT)
      : Float64Array.from(score);
  const from = new Int8Array(KEY_COUNT);
  const before = state.forwardRows[segment - 1];
  if (segment === 0 || before === undefined) return { row, from };
  const bestBefore = argmax(before);
  const switched = (before[bestBefore] ?? 0) - penalty;
  for (let key = 0; key < KEY_COUNT; key++) {
    const stay = before[key] ?? 0;
    const isStay = stay >= switched;
    row[key] = (row[key] ?? 0) + (isStay ? stay : switched);
    from[key] = isStay ? key : bestBefore;
  }
  return { row, from };
}

/**
 * The preferred key and shortfalls of the segments from `from` to the latest, given for each the best score of the rest of the passage after it in each key.
 * The traceback through the forward rows gives the best labelling.
 */
function weighedFrom(
  state: KeySearchState,
  from: number,
  backward: readonly Float64Array[],
  latest: Forward,
): Weighed {
  const count = backward.length;
  const forwardAt = (at: number) =>
    at === count - 1
      ? latest
      : { row: state.forwardRows[from + at], from: state.fromRows[from + at] };
  const preferred = new Int8Array(count);
  const shortfalls = new Float32Array(count * KEY_COUNT);
  let key = argmax(latest.row);
  const best = latest.row[key] ?? 0;
  for (let at = count - 1; at >= 0; at--) {
    preferred[at] = key;
    key = forwardAt(at).from?.[key] ?? key;
  }
  for (let at = 0; at < count; at++) {
    const forward = forwardAt(at).row;
    const after = backward[at];
    for (let each = 0; each < KEY_COUNT; each++)
      shortfalls[at * KEY_COUNT + each] =
        best - ((forward?.[each] ?? 0) + (after?.[each] ?? 0));
  }
  return { preferred, shortfalls };
}

function backwardRows(
  scores: readonly Float64Array[],
  penalty: number,
): readonly Float64Array[] {
  const rows = scores.map(() => new Float64Array(KEY_COUNT));
  for (let at = scores.length - 2; at >= 0; at--) {
    const after = rows[at + 1] as Float64Array;
    const next = scores[at + 1] as Float64Array;
    const here = rows[at] as Float64Array;
    let bestNext = -Infinity;
    for (let key = 0; key < KEY_COUNT; key++)
      bestNext = Math.max(bestNext, (next[key] ?? 0) + (after[key] ?? 0));
    for (let key = 0; key < KEY_COUNT; key++)
      here[key] = Math.max(
        (next[key] ?? 0) + (after[key] ?? 0),
        bestNext - penalty,
      );
  }
  return rows;
}

function freeze(
  state: KeySearchState,
  weighed: Weighed,
  from: number,
  until: number,
): void {
  for (let segment = from; segment < until; segment++) {
    const at = segment - from;
    state.frozenPreferred[segment] = weighed.preferred[at] ?? 0;
    state.frozenShortfalls[segment] = weighed.shortfalls.slice(
      at * KEY_COUNT,
      (at + 1) * KEY_COUNT,
    );
  }
}

function argmax(values: Float64Array): number {
  let best = 0;
  for (let index = 1; index < values.length; index++)
    if ((values[index] ?? 0) > (values[best] ?? 0)) best = index;
  return best;
}
