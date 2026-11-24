/**
 * The best labelling of a passage's segments with keys, found by dynamic programming over the segments
 * (Temperley, The Cognition of Basic Musical Structures, p. 188), worked out again at each event over a window of recent segments.
 *
 * The search keeps, for every segment the window has passed, the best score of a labelling ending there in each key.
 * At each event only the segments from the window's first to the latest are weighed again, from the scores and credits as heard now,
 * so the work per event does not grow with the piece, and a credit that comes or goes after its segment is complete counts in both directions of the search.
 * A segment the window has passed keeps the preferred key and shortfalls it had when the window left it.
 * Where it brings a key within the margin, its shortfall lets the music return free of cost to a key it left and still holds (see `keyReturns.ts`),
 * and the other mode of a key the best labelling holds stays offered near where the best labelling takes it (see `keyParallelModes.ts`).
 * A labelling that stays in a key from one segment to the next may earn a credit there beyond the segment's score, as where the segment holds the key's dominant (see `keyHeldDominants.ts`).
 * Once the key the opening assumes is known, the preferred labelling is that of a search in which a labelling that begins in a key on another tonic pays one change of key (see `keyOpening.ts`).
 * Temperley allows such a primacy factor as a preference rule (The Cognition of Basic Musical Structures, p. 193), so it is confined to the preference, a choice:
 * a key is offered where it is within the margin in either search, and its shortfall is the smaller of the two.
 * The credits for staying in a key likewise decide only the preference, so a key is also offered where it is within the margin in a search without them.
 * The same secondary dominant can be heard as tonicizing a chord in the key of the passage, or, where the music goes on in the key of the chord it resolves to, as a change of key to it
 * (Kostka, Payne and Almén, Tonal Harmony, 8th ed., p. 256), so a held dominant chooses between two hearings without making the other unreasonable.
 */
import { shortfallsWithParallelModes } from "#state/harmonicAnalysis/engine/layers/keys/keyParallelModes.ts";
import { KEY_COUNT } from "#state/harmonicAnalysis/engine/layers/keys/keyProfiles.ts";
import {
  earliestRemembered,
  shortfallsWithReturns,
} from "#state/harmonicAnalysis/engine/layers/keys/keyReturns.ts";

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
  /** The pitch class of the tonic the opening assumes, or undefined while nothing is assumed. */
  openingTonic: number | undefined;
}>;

/**
 * What the search carries from one event to the next. Its lists only grow: a step writes past the counts it was given and never changes what lies before them,
 * so carrying the state costs nothing, and stepping twice from one state gives the same result.
 * The forward rows and credits are kept for the segments the window has passed, the scores and pitch classes for every complete segment.
 * The search that charges the opening keeps forward rows of its own, which a step works out again on a copy where the opening tonic changes (see `withOpeningTonic`).
 */
export type KeySearchState = Readonly<{
  forwardRows: Float64Array[];
  /** The forward rows of the search that charges a labelling beginning away from the opening tonic, while that tonic is known. */
  chargedRows: Float64Array[];
  /** The forward rows of the search without the credits for staying in a key. */
  uncreditedRows: Float64Array[];
  scoreRows: Float64Array[];
  creditRows: (Float64Array | undefined)[];
  pitchClassRows: number[];
  completeCount: number;
  /** The opening tonic the charged forward rows were worked out with. */
  openingTonic: number | undefined;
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
    chargedRows: [],
    uncreditedRows: [],
    scoreRows: [],
    creditRows: [],
    pitchClassRows: [],
    completeCount: 0,
    openingTonic: undefined,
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
  given: KeySearchState,
  segments: SegmentScores,
  windowStart: number,
  penalty = CHANGE_PENALTY,
): KeySearch {
  const last = segments.count - 1;
  if (last < 0) return emptySearch(given);
  const state = withOpeningTonic(given, segments.openingTonic, penalty);
  const openingTonic = state.openingTonic;
  const from = Math.min(state.frozenCount, last);
  const scores = Array.from({ length: last - from + 1 }, (_, at) =>
    segments.scoreOf(from + at),
  );
  const credits = Array.from({ length: last - from + 1 }, (_, at) =>
    segments.stayingCreditOf(from + at),
  );
  for (let segment = state.completeCount; segment < last; segment++) {
    const score = scores[segment - from];
    if (score !== undefined) state.scoreRows[segment] = score;
    state.pitchClassRows[segment] = segments.pitchClassesOf(segment);
  }
  const forwards = forwardsFrom(state.forwardRows[from - 1], {
    scores,
    credits,
    penalty,
    openingTonic: undefined,
  });
  const charged =
    openingTonic === undefined
      ? undefined
      : forwardsFrom(state.chargedRows[from - 1], {
          scores,
          credits,
          penalty,
          openingTonic,
        });
  const uncredited = forwardsFrom(state.uncreditedRows[from - 1], {
    scores,
    credits: [],
    penalty,
    openingTonic: undefined,
  });
  const latest = forwards[forwards.length - 1] as Forward;
  const remembered = earliestRemembered(segments.secondsAt, from);
  const reaching = [...state.scoreRows.slice(remembered, from), ...scores];
  const backward = backwardRows(
    reaching,
    [...state.creditRows.slice(remembered, from), ...credits],
    penalty,
  );
  const offset = from - remembered;
  const normal = weighedFrom(forwards, backward.rows.slice(offset));
  const forwardAt = (segment: number) =>
    segment < from ? state.forwardRows[segment] : forwards[segment - from]?.row;
  const creditAt = (segment: number) =>
    segment < from ? state.creditRows[segment] : credits[segment - from];
  const withReturns = {
    ...normal,
    shortfalls: shortfallsWithReturns(
      {
        remembered,
        from,
        forwardAt,
        scoreRows: state.scoreRows,
        creditAt,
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
  const preferring = withSmallerShortfalls(
    charged === undefined
      ? withReturns
      : weighedFrom(charged, backward.rows.slice(offset)),
    [
      ...(charged === undefined ? [] : [withReturns]),
      weighedFrom(uncredited, backwardRows(scores, [], penalty).rows),
    ],
  );
  const weighed = {
    ...preferring,
    shortfalls: shortfallsWithParallelModes(
      preferring.shortfalls,
      {
        from,
        count: segments.count,
        preferredAt: (segment) =>
          segment < from
            ? (state.frozenPreferred[segment] ?? 0)
            : (preferring.preferred[segment - from] ?? 0),
        secondsAt: segments.secondsAt,
      },
      KEY_MARGIN,
    ),
  };
  const frozenCount = Math.max(from, Math.min(windowStart, last));
  freeze(
    state,
    { weighed, forwards, charged, uncredited, credits },
    from,
    frozenCount,
  );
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

/**
 * The state to step from: the one given, or, where the opening tonic has changed since the charged forward rows were worked out,
 * a copy whose charged rows are worked out again from the first segment, since every labelling's score in that search depends on the key it begins in.
 * The preferred keys and shortfalls of segments already frozen stay as they were.
 */
function withOpeningTonic(
  state: KeySearchState,
  openingTonic: number | undefined,
  penalty: number,
): KeySearchState {
  if (state.openingTonic === openingTonic) return state;
  const kept = openingTonic === undefined ? 0 : state.forwardRows.length;
  const charged = forwardsFrom(undefined, {
    scores: state.scoreRows.slice(0, kept),
    credits: state.creditRows.slice(0, kept),
    penalty,
    openingTonic,
  });
  return {
    ...state,
    chargedRows: charged.map((each) => each.row),
    openingTonic,
  };
}

/** The preferred labelling of the search that decides the preference, with each key's smallest shortfall over it and the other searches. */
function withSmallerShortfalls(
  preferring: Weighed,
  others: readonly Weighed[],
): Weighed {
  return {
    ...preferring,
    shortfalls: preferring.shortfalls.map((shortfall, at) =>
      others.reduce(
        (smallest, other) =>
          Math.min(smallest, other.shortfalls[at] ?? Infinity),
        shortfall,
      ),
    ),
  };
}

/** The segments weighed: each one's score for every key and its credits for staying in a key, from the first weighed on, and the tonic the opening assumes. */
type Weights = Readonly<{
  scores: readonly (Float64Array | undefined)[];
  credits: readonly (Float64Array | undefined)[];
  penalty: number;
  openingTonic: number | undefined;
}>;

/**
 * The forward rows of the segments weighed, from the row of the segment before the first, if there is one.
 * Where there is none, the first is the passage's first segment, and a labelling that begins there on another tonic than the opening's pays one change of key.
 */
function forwardsFrom(
  before: Float64Array | undefined,
  { scores, credits, penalty, openingTonic }: Weights,
): readonly Forward[] {
  const forwards: Forward[] = [];
  let previous = before;
  for (let at = 0; at < scores.length; at++) {
    const forward = forwardOf(previous, scores[at], credits[at], penalty);
    if (previous === undefined && openingTonic !== undefined)
      chargeOtherTonics(forward.row, openingTonic, penalty);
    forwards.push(forward);
    previous = forward.row;
  }
  return forwards;
}

function chargeOtherTonics(
  row: Float64Array,
  tonic: number,
  penalty: number,
): void {
  for (let key = 0; key < KEY_COUNT; key++)
    if (key % 12 !== tonic) row[key] = (row[key] ?? 0) - penalty;
}

/**
 * The best score of a labelling ending at the segment in each key, and the key at the segment before that it came from.
 * Where coming from another key scores as well as staying, the labelling comes from the other key, so that of two labellings that score the same,
 * the best is the one that changes key later: a listener remains in the key they are in unless there is strong and persistent evidence against it
 * (Temperley, The Cognition of Basic Musical Structures, p. 188).
 */
function forwardOf(
  before: Float64Array | undefined,
  score: Float64Array | undefined,
  credit: Float64Array | undefined,
  penalty: number,
): Forward {
  const row =
    score === undefined
      ? new Float64Array(KEY_COUNT)
      : Float64Array.from(score);
  const from = new Int8Array(KEY_COUNT);
  if (before === undefined) return { row, from };
  const bestBefore = argmax(before);
  const switched = (before[bestBefore] ?? 0) - penalty;
  for (let key = 0; key < KEY_COUNT; key++) {
    const stay = (before[key] ?? 0) + (credit?.[key] ?? 0);
    const isStay = stay > switched || key === bestBefore;
    row[key] = (row[key] ?? 0) + (isStay ? stay : switched);
    from[key] = isStay ? key : bestBefore;
  }
  return { row, from };
}

/**
 * The preferred key and shortfalls of the segments weighed, given for each its forward row and the best score of the rest of the passage after it in each key.
 * The traceback through the forward rows gives the best labelling.
 */
function weighedFrom(
  forwards: readonly Forward[],
  backward: readonly Float64Array[],
): Weighed {
  const count = backward.length;
  const latest = forwards[count - 1] as Forward;
  const forwardAt = (at: number) => forwards[at] as Forward;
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

/** What a step found for the segments weighed, which those the window passes keep. */
type Found = Readonly<{
  weighed: Weighed;
  forwards: readonly Forward[];
  charged: readonly Forward[] | undefined;
  uncredited: readonly Forward[];
  credits: readonly (Float64Array | undefined)[];
}>;

function freeze(
  state: KeySearchState,
  { weighed, forwards, charged, uncredited, credits }: Found,
  from: number,
  until: number,
): void {
  for (let segment = from; segment < until; segment++) {
    const at = segment - from;
    state.forwardRows[segment] =
      forwards[at]?.row ?? new Float64Array(KEY_COUNT);
    if (charged !== undefined)
      state.chargedRows[segment] =
        charged[at]?.row ?? new Float64Array(KEY_COUNT);
    state.uncreditedRows[segment] =
      uncredited[at]?.row ?? new Float64Array(KEY_COUNT);
    state.creditRows[segment] = credits[at];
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
