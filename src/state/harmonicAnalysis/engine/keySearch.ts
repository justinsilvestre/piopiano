/**
 * The best labelling of a passage's segments with keys, found by dynamic programming over the segments
 * (Temperley, The Cognition of Basic Musical Structures, p. 188), worked out again at each event over a window of recent segments.
 *
 * The search keeps, for every complete segment, the best score of a labelling ending there in each key, and the key it came from.
 * A segment is complete once an event in a later segment is heard, and these rows never change after that.
 * At each event only the segments from the window's first to the latest are weighed again, so the work per event does not grow with the piece.
 * A segment the window has passed keeps the preferred key and shortfalls it had when the window left it.
 * Where it brings a key within the margin, its shortfall lets the music return free of cost to a key it left and still holds (see `keyReturns.ts`),
 * and the other mode of a key the best labelling holds stays offered near where the best labelling takes it (see `keyParallelModes.ts`).
 * A labelling that stays in a key from one segment to the next may earn a credit there beyond the segment's score, as where the segment holds the key's dominant (see `keyHeldDominants.ts`).
 */
import { shortfallsWithParallelModes } from "#state/harmonicAnalysis/engine/keyParallelModes.ts";
import { KEY_COUNT } from "#state/harmonicAnalysis/engine/keyProfiles.ts";
import {
  earliestRemembered,
  shortfallsWithReturns,
} from "#state/harmonicAnalysis/engine/keyReturns.ts";

/** Temperley's cost of a change of key between segments (KPR 2, p. 188), the value he used for the Kostka–Payne corpus (pp. 191–192). He set it anew for each corpus. */
export const CHANGE_PENALTY = 12;

/** How far behind the best labelling a key may fall at a segment and still be offered there. Its size is a choice, not from a source. It matches the number of keys the engine held at a time before. */
export const KEY_MARGIN = 8;

/** The segments heard so far: how many there are, each one's score for every key as heard now, and when each begins, in seconds. */
export type SegmentScores = Readonly<{
  count: number;
  scoreOf: (segment: number) => Float64Array;
  /** What a labelling that stays in each key from the segment before earns at the segment beyond its score, as heard now, or undefined where it earns nothing. */
  stayingCreditOf: (segment: number) => Float64Array | undefined;
  secondsAt: (segment: number) => number;
  /** The pitch classes sounding in a complete segment, as a 12-bit mask. */
  pitchClassesOf: (segment: number) => number;
}>;

/**
 * What the search carries from one event to the next. Its lists only grow: a step writes past the counts it was given and never changes what lies before them,
 * so carrying the state costs nothing, and stepping twice from one state gives the same result.
 */
export type KeySearchState = Readonly<{
  forwardRows: Float64Array[];
  fromRows: Int8Array[];
  scoreRows: Float64Array[];
  creditRows: (Float64Array | undefined)[];
  pitchClassRows: number[];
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
  /** The first segment weighed at this step, from which the best labelling through a key at a segment can be traced (see `keysThrough`). */
  tracedFrom: number;
  /** For each segment weighed and each key, the key at the segment before on the best labelling with that key there. */
  cameFrom: Int8Array;
  /** For each segment weighed and each key, the key at the segment after on the best labelling with that key there. */
  goesTo: Int8Array;
}>;

export function newKeySearch(): KeySearchState {
  return {
    forwardRows: [],
    fromRows: [],
    scoreRows: [],
    creditRows: [],
    pitchClassRows: [],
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
 * The keys of the segments from `tracedFrom` to the latest on the best labelling that has the key at the segment,
 * which must lie from `tracedFrom` on.
 */
export function keysThrough(
  search: KeySearch,
  segment: number,
  key: number,
): Int8Array {
  const { tracedFrom, cameFrom, goesTo } = search;
  const keys = new Int8Array(search.segmentCount - tracedFrom);
  const at = segment - tracedFrom;
  keys[at] = key;
  for (let each = at; each > 0; each--)
    keys[each - 1] = cameFrom[each * KEY_COUNT + (keys[each] ?? 0)] ?? 0;
  for (let each = at; each < keys.length - 1; each++)
    keys[each + 1] = goesTo[each * KEY_COUNT + (keys[each] ?? 0)] ?? 0;
  return keys;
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
  const credits = Array.from({ length: last - from + 1 }, (_, at) =>
    segments.stayingCreditOf(from + at),
  );
  const weightsAt = (segment: number) => ({
    score: scores[segment - from],
    credit: credits[segment - from],
  });
  for (let segment = state.completeCount; segment < last; segment++) {
    keepForward(state, segment, weightsAt(segment), penalty);
    state.pitchClassRows[segment] = segments.pitchClassesOf(segment);
  }
  const latest = forwardOf(state, last, weightsAt(last), penalty);
  const remembered = earliestRemembered(segments.secondsAt, from);
  const reaching = [...state.scoreRows.slice(remembered, from), ...scores];
  const backward = backwardRows(
    reaching,
    [...state.creditRows.slice(remembered, from), ...credits],
    penalty,
  );
  const offset = from - remembered;
  const normal = weighedFrom(state, from, backward.rows.slice(offset), latest);
  const withReturns = {
    ...normal,
    shortfalls: shortfallsWithReturns(
      {
        remembered,
        from,
        forwardRows: state.forwardRows,
        scoreRows: state.scoreRows,
        creditRows: state.creditRows,
        pitchClassRows: state.pitchClassRows,
        scores: reaching,
        backward: backward.rows,
        best: Math.max(...latest.row),
        shortfalls: normal.shortfalls,
        secondsAt: segments.secondsAt,
      },
      KEY_MARGIN,
      penalty,
    ),
  };
  const weighed = {
    ...withReturns,
    shortfalls: shortfallsWithParallelModes(
      withReturns.shortfalls,
      {
        from,
        count: segments.count,
        preferredAt: (segment) =>
          segment < from
            ? (state.frozenPreferred[segment] ?? 0)
            : (normal.preferred[segment - from] ?? 0),
        secondsAt: segments.secondsAt,
      },
      KEY_MARGIN,
    ),
  };
  const frozenCount = Math.max(from, Math.min(windowStart, last));
  freeze(state, weighed, from, frozenCount);
  return {
    state: { ...state, completeCount: last, frozenCount },
    segmentCount: segments.count,
    windowPreferred: weighed.preferred.slice(frozenCount - from),
    windowShortfalls: weighed.shortfalls.slice(
      (frozenCount - from) * KEY_COUNT,
    ),
    tracedFrom: from,
    cameFrom: weighed.cameFrom,
    goesTo: backward.goesTo.slice(offset * KEY_COUNT),
  };
}

type Forward = Readonly<{ row: Float64Array; from: Int8Array }>;

/** A segment's score for every key, and what a labelling that stays in each key from the segment before earns there beyond it. */
type Weights = Readonly<{
  score: Float64Array | undefined;
  credit: Float64Array | undefined;
}>;

type Weighed = Readonly<{
  preferred: Int8Array;
  shortfalls: Float32Array;
  cameFrom: Int8Array;
}>;

type Backward = Readonly<{
  rows: readonly Float64Array[];
  goesTo: Int8Array;
}>;

function emptySearch(state: KeySearchState): KeySearch {
  return {
    state,
    segmentCount: 0,
    windowPreferred: new Int8Array(0),
    windowShortfalls: new Float32Array(0),
    tracedFrom: 0,
    cameFrom: new Int8Array(0),
    goesTo: new Int8Array(0),
  };
}

function keepForward(
  state: KeySearchState,
  segment: number,
  weights: Weights,
  penalty: number,
): void {
  const { row, from } = forwardOf(state, segment, weights, penalty);
  state.forwardRows[segment] = row;
  state.fromRows[segment] = from;
  if (weights.score !== undefined) state.scoreRows[segment] = weights.score;
  state.creditRows[segment] = weights.credit;
}

/** The best score of a labelling ending at the segment in each key, and the key at the segment before that it came from. */
function forwardOf(
  state: KeySearchState,
  segment: number,
  { score, credit }: Weights,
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
    const stay = (before[key] ?? 0) + (credit?.[key] ?? 0);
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
  const cameFrom = new Int8Array(count * KEY_COUNT);
  let key = argmax(latest.row);
  const best = latest.row[key] ?? 0;
  for (let at = count - 1; at >= 0; at--) {
    preferred[at] = key;
    key = forwardAt(at).from?.[key] ?? key;
  }
  for (let at = 0; at < count; at++) {
    const forward = forwardAt(at);
    const after = backward[at];
    for (let each = 0; each < KEY_COUNT; each++) {
      shortfalls[at * KEY_COUNT + each] =
        best - ((forward.row?.[each] ?? 0) + (after?.[each] ?? 0));
      cameFrom[at * KEY_COUNT + each] = forward.from?.[each] ?? each;
    }
  }
  return { preferred, shortfalls, cameFrom };
}

/** The best score of the rest of the passage after each segment in each key, and the key the next segment takes on that labelling. */
function backwardRows(
  scores: readonly Float64Array[],
  credits: readonly (Float64Array | undefined)[],
  penalty: number,
): Backward {
  const rows = scores.map(() => new Float64Array(KEY_COUNT));
  const goesTo = new Int8Array(scores.length * KEY_COUNT);
  for (let key = 0; key < KEY_COUNT; key++)
    goesTo[(scores.length - 1) * KEY_COUNT + key] = key;
  for (let at = scores.length - 2; at >= 0; at--) {
    const after = rows[at + 1] as Float64Array;
    const next = scores[at + 1] as Float64Array;
    const here = rows[at] as Float64Array;
    let bestNext = 0;
    for (let key = 1; key < KEY_COUNT; key++)
      if (
        (next[key] ?? 0) + (after[key] ?? 0) >
        (next[bestNext] ?? 0) + (after[bestNext] ?? 0)
      )
        bestNext = key;
    const switched = (next[bestNext] ?? 0) + (after[bestNext] ?? 0) - penalty;
    const credit = credits[at + 1];
    for (let key = 0; key < KEY_COUNT; key++) {
      const stay = (next[key] ?? 0) + (after[key] ?? 0) + (credit?.[key] ?? 0);
      const isStay = stay >= switched;
      here[key] = isStay ? stay : switched;
      goesTo[at * KEY_COUNT + key] = isStay ? key : bestNext;
    }
  }
  return { rows, goesTo };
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
