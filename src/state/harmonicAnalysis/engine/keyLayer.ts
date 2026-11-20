/**
 * The key layer: Temperley's key model (see `keySearch.ts`) as key hypotheses and their ranking.
 * A key hypothesis is a maximal stretch of segments over which its key is offered (see `keyRuns.ts`).
 * Keys depend only on the notes, so the layer is stepped once at each event, before anything is built on the keys.
 * Only the runs that reach the window are worked out again; those that ended before it stay as they were given.
 */
import type { Ranking } from "#state/harmonicAnalysis/analysis.ts";
import { keyHindsightStart } from "#state/harmonicAnalysis/engine/hindsight.ts";
import {
  covers,
  type Hypothesis,
  isLive,
  type KeyHypothesis,
  type Reason,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { heldDominantCreditsOf } from "#state/harmonicAnalysis/engine/keyHeldDominants.ts";
import {
  keyIndexOf,
  keyOfIndex,
  keyScoresOf,
} from "#state/harmonicAnalysis/engine/keyProfiles.ts";
import {
  type KeptKeyRanking,
  keyRankingOf,
  type NamedRun,
  noKeyRanking,
} from "#state/harmonicAnalysis/engine/keyRanking.ts";
import { keyReasonFinder } from "#state/harmonicAnalysis/engine/keyReasons.ts";
import {
  type KeyRun,
  keyRunsOf,
  type SegmentPlaces,
} from "#state/harmonicAnalysis/engine/keyRuns.ts";
import {
  KEY_MARGIN,
  type KeySearchState,
  newKeySearch,
  searchKeys,
  shortfallAt,
} from "#state/harmonicAnalysis/engine/keySearch.ts";
import {
  type HeardSegmentWithBass,
  heardSegmentOf,
  type KeySegmentation,
  keySegmentationOf,
} from "#state/harmonicAnalysis/engine/keySegments.ts";
import { ofKinds } from "#state/harmonicAnalysis/engine/revision.ts";
import type { Heard } from "#state/harmonicAnalysis/observations/heard.ts";
import {
  allKeys,
  hasSignature,
  type Key,
  keyId,
  keyName,
  majorKey,
  minorKey,
} from "#state/harmonicAnalysis/patterns/key.ts";

/** What the key layer carries from one event to the next. */
export type KeyLayerState = Readonly<{
  search: KeySearchState;
  /** For each key, the run that goes on into the window from before it, if any. */
  crossing: readonly (KeyRun | undefined)[];
  ranking: KeptKeyRanking;
}>;

/** The key layer before any event is heard. Its search grows its own lists, so each passage needs its own. */
export function newKeyLayer(): KeyLayerState {
  return {
    search: newKeySearch(),
    crossing: [],
    ranking: noKeyRanking,
  };
}

export type KeyLayer = Readonly<{
  state: KeyLayerState;
  /** The key hypotheses that differ from those held: the runs given anew or changed, and those no longer given, closed. */
  hypotheses: readonly KeyHypothesis[];
  ranking: Ranking;
  /** How far the best labelling that has the key at the event falls behind the best labelling of all. */
  shortfallAt: (key: Key, event: number) => number;
  /** The first event of the window's first segment: what lies before it is as it was given before. */
  windowStart: number;
}>;

/** The key layer after the latest event, from the hypotheses held before it and the layer's state. */
export function steppedKeyLayer(
  heard: Heard,
  held: ReadonlyMap<string, Hypothesis>,
  state: KeyLayerState,
): KeyLayer {
  // Before any note sounds, every key fits equally, which says nothing about any of them.
  if (!isAnyNoteHeard(heard)) return silentLayer(state);
  const segmentation = keySegmentationOf(heard.observations);
  const { segmentOfEvent, starts, end, secondsPerWhole } = segmentation;
  const weighedAt = segmentWeigher(heard);
  const search = searchKeys(
    state.search,
    {
      count: (segmentOfEvent[heard.eventIndex] ?? 0) + 1,
      scoreOf: (segment) => weighedAt(segment).scores,
      stayingCreditOf: (segment) => weighedAt(segment).credits,
      secondsAt: (segment) => (starts[segment] ?? end) * secondsPerWhole,
      pitchClassesOf: (segment) => weighedAt(segment).heard.pitchClasses,
    },
    segmentOfEvent[keyHindsightStart(heard)] ?? 0,
  );
  const places = segmentPlacesOf(segmentation, heard.eventIndex);
  const { runs, crossing } = keyRunsOf(search, state.crossing, places);
  const spell = (index: number) =>
    keyOfIndex(index, heard.events[0]?.keySignature.fifths ?? 0);
  const named = runs.flatMap((run) => {
    const id = idOf(run, spell(run.key), places);
    return id === undefined ? [] : [{ id, run }];
  });
  const { ranking, kept } = keyRankingOf(search, named, state.ranking, places);
  const reasonOf = keyReasonFinder(heard, search, spell);
  const given = named.map((each) =>
    hypothesisOf(each, { spell, reasonOf, places }, held),
  );
  const window = search.state.frozenCount;
  return {
    state: {
      search: search.state,
      crossing,
      ranking: kept,
    },
    hypotheses: [
      ...given.filter((each) => each !== held.get(each.id)),
      ...closed(held, new Set(named.map((each) => each.id)), {
        weighedFrom: places.firstEventOf(search.tracedFrom),
        latestEvent: heard.eventIndex,
      }),
    ],
    ranking,
    windowStart: places.firstEventOf(window),
    shortfallAt: (key, event) =>
      Math.max(
        0,
        shortfallAt(
          search,
          Math.min(segmentOfEvent[event] ?? 0, search.segmentCount - 1),
          keyIndexOf(key),
        ),
      ),
  };
}

/**
 * The keys the analysis takes part of the music at the latest event to be in: those of the live key hypotheses that include it,
 * or the keys of the written signature before any does.
 */
export function keysHeard(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
): readonly Key[] {
  const live = ofKinds(hypotheses, ["Key"]).flatMap((each) =>
    each.kind === "Key" && covers(each, heard.eventIndex) ? [each.key] : [],
  );
  if (live.length > 0) return live;
  const signature = heard.events[0]?.keySignature;
  return signature === undefined
    ? []
    : allKeys().filter((each) => hasSignature(each, signature));
}

type WeighedSegment = Readonly<{
  heard: HeardSegmentWithBass;
  scores: Float64Array;
  credits: Float64Array | undefined;
}>;

/** Weighs each segment as heard up to the latest event once: its notes, its score for every key, and the credits for staying in a key whose dominant it holds. */
function segmentWeigher(heard: Heard): (segment: number) => WeighedSegment {
  const weighed = new Map<number, WeighedSegment>();
  return (segment) => {
    const known = weighed.get(segment);
    if (known !== undefined) return known;
    const notes = heardSegmentOf(heard, segment);
    const before = segment > 0 ? heardSegmentOf(heard, segment - 1) : undefined;
    const scores = keyScoresOf(notes);
    const result = {
      heard: notes,
      scores,
      credits: heldDominantCreditsOf(notes, before, scores),
    };
    weighed.set(segment, result);
    return result;
  };
}

/** How a run's key hypothesis is written: its key's spelling, its reason, and where its segments lie. */
type Writing = Readonly<{
  spell: (index: number) => Key;
  reasonOf: (run: KeyRun) => Reason;
  places: SegmentPlaces;
}>;

/** Where each segment's events lie, the first event at or after its start found by a binary search. */
function segmentPlacesOf(
  { segmentOfEvent }: KeySegmentation,
  latestEvent: number,
): SegmentPlaces {
  return {
    latestEvent,
    firstEventOf: (segment) => {
      let low = 0;
      let high = segmentOfEvent.length;
      while (low < high) {
        const middle = (low + high) >> 1;
        if ((segmentOfEvent[middle] ?? 0) < segment) low = middle + 1;
        else high = middle;
      }
      return low;
    },
  };
}

/** The id of the key hypothesis the run gives, or undefined for a run with no event in it. */
function idOf(
  run: KeyRun,
  key: Key,
  places: SegmentPlaces,
): string | undefined {
  const { start, end } = spanOf(run, places);
  return start < (end ?? places.latestEvent + 1)
    ? `key:${start}:${keyId(key)}`
    : undefined;
}

/** The run's span in events: from its first segment, up to the segment after it unless it reaches the latest segment. */
function spanOf(
  run: KeyRun,
  places: SegmentPlaces,
): Readonly<{ start: number; end: number | undefined }> {
  const end = places.firstEventOf(run.last + 1);
  return {
    start: places.firstEventOf(run.first),
    end: end > places.latestEvent ? undefined : end,
  };
}

/** The key hypothesis the run gives, or the one held where it says the same. */
function hypothesisOf(
  { id, run }: NamedRun,
  { spell, reasonOf, places }: Writing,
  held: ReadonlyMap<string, Hypothesis>,
): KeyHypothesis {
  const { start, end } = spanOf(run, places);
  const status = end === undefined ? "Open" : "Ended";
  const reason = reasonOf(run);
  const known = held.get(id);
  if (
    known?.kind === "Key" &&
    known.start === start &&
    known.end === end &&
    known.status === status &&
    known.reasons.length === 1 &&
    known.reasons[0]?.condition === reason.condition
  )
    return known;
  const key = spell(run.key);
  return {
    kind: "Key",
    id,
    layer: "Key",
    label: keyName(key),
    claim: `The music is in ${keyName(key)}.`,
    pattern: key.mode === "Major" ? majorKey : minorKey,
    start,
    end,
    status,
    fit: 1,
    restsOn: [],
    reasons: [reason],
    key,
    confirmedBy: confirmationHeld(held, id, key, { start, end }),
  };
}

/**
 * The cadence that confirmed the key over the run, as held before: the hypothesis's own, or that of a hypothesis of the same key over the same music,
 * which the run replaces where hindsight moved its start.
 */
function confirmationHeld(
  held: ReadonlyMap<string, Hypothesis>,
  id: string,
  key: Key,
  { start, end }: Readonly<{ start: number; end: number | undefined }>,
): string | undefined {
  const known = held.get(id);
  if (known?.kind === "Key" && known.confirmedBy !== undefined)
    return known.confirmedBy;
  const confirmations = ofKinds(held, ["Key"]).flatMap((each) =>
    each.kind === "Key" &&
    each.confirmedBy !== undefined &&
    keyId(each.key) === keyId(key) &&
    each.start < (end ?? Number.POSITIVE_INFINITY) &&
    (each.end === undefined || start < each.end)
      ? [each.confirmedBy]
      : [],
  );
  return confirmations[0];
}

/**
 * The live key hypotheses held whose span reaches the segments weighed again, and which are no longer given, closed.
 * One that was open ends at the latest event, so that it can settle once the hindsight has passed it.
 */
function closed(
  held: ReadonlyMap<string, Hypothesis>,
  given: ReadonlySet<string>,
  {
    weighedFrom,
    latestEvent,
  }: Readonly<{ weighedFrom: number; latestEvent: number }>,
): readonly KeyHypothesis[] {
  return ofKinds(held, ["Key"]).flatMap((each) =>
    each.kind === "Key" &&
    isLive(each) &&
    (each.end === undefined || each.end > weighedFrom) &&
    !given.has(each.id)
      ? [{ ...each, status: "Closed" as const, end: each.end ?? latestEvent }]
      : [],
  );
}

/** Whether a note has begun by the latest event. */
function isAnyNoteHeard(heard: Heard): boolean {
  const first = heard.observations.notes[0];
  return first !== undefined && first.eventIndex <= heard.eventIndex;
}

/** The layer while nothing has sounded: no key offered, and nothing carried on. */
function silentLayer(state: KeyLayerState): KeyLayer {
  return {
    state,
    hypotheses: [],
    ranking: { best: [], alternatives: [], margin: KEY_MARGIN },
    shortfallAt: () => Number.POSITIVE_INFINITY,
    windowStart: 0,
  };
}
