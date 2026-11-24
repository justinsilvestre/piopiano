/**
 * The key layer: Temperley's key model (see `keySearch.ts`) as key hypotheses and their ranking.
 * A key hypothesis is a maximal stretch of segments over which its key is offered (see `keyRuns.ts`).
 * Keys depend on the notes and on the chord path as it stood after the event before: the dominants it holds (see `keyHeldDominantChords.ts`) and the chord the piece opens on (see `keyOpening.ts`).
 * So the layer is stepped once at each event, before anything is built on the keys.
 * Only the runs that reach the window are worked out again; those that ended before it stay as they were given.
 */
import { equals } from "#core/equals.ts";
import type { Ranking, Segment } from "#state/harmonicAnalysis/analysis.ts";
import {
  covers,
  type Hypothesis,
  isLive,
  type KeyHypothesis,
  type Reason,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  heldDominantChordOf,
  isTonicizedTriad,
  type PathChord,
  pathChordsOf,
  rootOf,
} from "#state/harmonicAnalysis/engine/layers/keys/keyHeldDominantChords.ts";
import {
  heldDominantCreditsOf,
  heldDominantCreditsOn,
} from "#state/harmonicAnalysis/engine/layers/keys/keyHeldDominants.ts";
import {
  type OpeningChord,
  openingChordOf,
} from "#state/harmonicAnalysis/engine/layers/keys/keyOpening.ts";
import {
  KEY_COUNT,
  keyIndexOf,
  keyOfIndex,
  keyScoresOf,
} from "#state/harmonicAnalysis/engine/layers/keys/keyProfiles.ts";
import {
  type KeptKeyRanking,
  keyRankingOf,
  type NamedRun,
  noKeyRanking,
} from "#state/harmonicAnalysis/engine/layers/keys/keyRanking.ts";
import { keyReasonFinder } from "#state/harmonicAnalysis/engine/layers/keys/keyReasons.ts";
import {
  type KeyRun,
  keyRunsOf,
  type SegmentPlaces,
} from "#state/harmonicAnalysis/engine/layers/keys/keyRuns.ts";
import {
  KEY_MARGIN,
  type KeySearchState,
  newKeySearch,
  searchKeys,
  shortfallAt,
} from "#state/harmonicAnalysis/engine/layers/keys/keySearch.ts";
import {
  type HeardSegmentWithBass,
  heardSegmentOf,
  type KeySegmentation,
  keySegmentationOf,
} from "#state/harmonicAnalysis/engine/layers/keys/keySegments.ts";
import {
  type Heard,
  hasStopped,
  heardUpTo,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { keyHindsightStart } from "#state/harmonicAnalysis/engine/ranking/hindsight.ts";
import { ofKinds } from "#state/harmonicAnalysis/engine/revision.ts";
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
  /** For each key index, the complete segments where the chord path held its dominant and staying in it earned a credit, in order, with the chord. Its lists only grow. */
  heldDominants: readonly HeldDominant[][];
}>;

/** A complete segment where the chord path held a key's dominant, and the chord it held. */
type HeldDominant = Readonly<{ segment: number; chord: PathChord }>;

/** The key layer before any event is heard. Its search grows its own lists, so each passage needs its own. */
export function newKeyLayer(): KeyLayerState {
  return {
    search: newKeySearch(),
    crossing: [],
    ranking: noKeyRanking,
    heldDominants: Array.from({ length: KEY_COUNT }, () => []),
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

/** The key layer after the latest event, from the hypotheses held before it, the best path of chords after the event before, and the layer's state. */
export function steppedKeyLayer(
  heard: Heard,
  held: ReadonlyMap<string, Hypothesis>,
  state: KeyLayerState,
  chordPath: readonly Segment[],
): KeyLayer {
  // Where the music has stopped, no note is heard that the keys have not weighed, so the keys are weighed as at the last event, against the chord path as it now stands.
  if (hasStopped(heard))
    return steppedKeyLayer(
      heardUpTo(heard.observations, heard.eventIndex - 1),
      held,
      state,
      chordPath,
    );
  // Before any note sounds, every key fits equally, which says nothing about any of them.
  if (!isAnyNoteHeard(heard)) return silentLayer(state);
  const segmentation = keySegmentationOf(heard.observations);
  const { segmentOfEvent, starts, end, secondsPerWhole } = segmentation;
  const places = segmentPlacesOf(segmentation, heard.eventIndex);
  const opening = openingChordOf(heard, held, chordPath);
  const weighedAt = segmentWeigher(
    heard,
    () =>
      pathChordsOf(
        chordPath,
        held,
        heard.observations.events,
        places.firstEventOf(Math.max(0, state.search.frozenCount - 1)),
      ),
    opening?.chordId,
  );
  const search = searchKeys(
    state.search,
    {
      count: (segmentOfEvent[heard.eventIndex] ?? 0) + 1,
      scoreOf: (segment) => weighedAt(segment).scores,
      stayingCreditOf: (segment) => weighedAt(segment).credits,
      secondsAt: (segment) => (starts[segment] ?? end) * secondsPerWhole,
      pitchClassesOf: (segment) => weighedAt(segment).heard.pitchClasses,
      openingTonic: opening?.tonic,
    },
    segmentOfEvent[keyHindsightStart(heard)] ?? 0,
  );
  keepHeldDominants(state, search.state.completeCount, weighedAt);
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
    hypothesisOf(
      each,
      { spell, reasonOf, places, heldDominants: state.heldDominants, opening },
      held,
    ),
  );
  const window = search.state.frozenCount;
  return {
    state: {
      search: search.state,
      crossing,
      ranking: kept,
      heldDominants: state.heldDominants,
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
  /** The chord through which the segment holds a dominant on the chord path, if it does. */
  heldChord: PathChord | undefined;
}>;

/**
 * Weighs each segment as heard up to the latest event once: its notes, its score for every key, and the credits for staying in a key whose dominant it holds.
 * A complete segment holds a dominant where the chord path holds one through it and the segment before, and otherwise where its notes do (see `keyHeldDominants.ts`).
 * The chord path has not yet reached the end of the latest segment, so there only the notes are read.
 * Where the chord path holds a tonic instead, the segment earns no credit from either: the chord the piece opens on, where it is taken for the tonic,
 * since the first chord is the tonic, or a dominant before the downbeat (Kostka, Payne and Almén, p. 180), and a major triad reached from its own dominant (see `isTonicizedTriad`).
 */
function segmentWeigher(
  heard: Heard,
  pathChords: () => readonly PathChord[],
  openingChordId: string | undefined,
): (segment: number) => WeighedSegment {
  const weighed = new Map<number, WeighedSegment>();
  const { segmentOfEvent, starts, end } = keySegmentationOf(heard.observations);
  const latest = segmentOfEvent[heard.eventIndex] ?? 0;
  const spanOf = (segment: number) => ({
    start: starts[segment] ?? end,
    end: starts[segment + 1] ?? end,
  });
  return (segment) => {
    const known = weighed.get(segment);
    if (known !== undefined) return known;
    const notes = heardSegmentOf(heard, segment);
    const before = segment > 0 ? heardSegmentOf(heard, segment - 1) : undefined;
    const scores = keyScoresOf(notes);
    const path = segment > 0 && segment < latest ? pathChords() : [];
    const pathHeld = heldDominantChordOf(
      path,
      spanOf(segment),
      spanOf(segment - 1),
    );
    const isTonicHeld =
      pathHeld !== undefined &&
      (pathHeld.id === openingChordId || isTonicizedTriad(path, pathHeld));
    const heldChord = isTonicHeld ? undefined : pathHeld;
    const result = {
      heard: notes,
      scores,
      credits: isTonicHeld
        ? undefined
        : heldChord === undefined
          ? heldDominantCreditsOf(notes, before, scores)
          : heldDominantCreditsOn(rootOf(heldChord), scores),
      heldChord,
    };
    weighed.set(segment, result);
    return result;
  };
}

/** Notes, for the segments completed at this step, the keys whose dominant the chord path held there and which earned a credit for it. */
function keepHeldDominants(
  state: KeyLayerState,
  completeCount: number,
  weighedAt: (segment: number) => WeighedSegment,
): void {
  for (
    let segment = state.search.completeCount;
    segment < completeCount;
    segment++
  ) {
    const { heldChord: chord, credits } = weighedAt(segment);
    if (chord === undefined || credits === undefined) continue;
    credits.forEach((credit, key) => {
      const list = state.heldDominants[key];
      if (
        credit > 0 &&
        list !== undefined &&
        (list.at(-1)?.segment ?? -1) < segment
      )
        list.push({ segment, chord });
    });
  }
}

/** The reasons a run's key has from the dominants the chord path held over the run's segments: one for each chord, through it. */
function heldDominantReasonsOf(
  run: KeyRun,
  heldDominants: readonly HeldDominant[][],
  keyLabel: string,
): readonly Reason[] {
  const list = heldDominants[run.key] ?? [];
  let low = 0;
  let high = list.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if ((list[middle]?.segment ?? 0) < run.first) low = middle + 1;
    else high = middle;
  }
  const chords = new Map<string, PathChord>();
  for (let at = low; at < list.length; at++) {
    const each = list[at] as HeldDominant;
    if (each.segment > run.last) break;
    chords.set(each.chord.id, each.chord);
  }
  return [...chords.values()].map((chord) => ({
    condition: `${chord.label} is held over its root here, as the dominant of ${keyLabel}.`,
    isMet: true,
    noteIds: [],
    via: chord.id,
  }));
}

/** How a run's key hypothesis is written: its key's spelling, its reason, where its segments lie, the dominants the chord path held, and the chord the piece opens on, if one is known. */
type Writing = Readonly<{
  spell: (index: number) => Key;
  reasonOf: (run: KeyRun) => Reason;
  places: SegmentPlaces;
  heldDominants: readonly HeldDominant[][];
  opening: OpeningChord | undefined;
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
  { spell, reasonOf, places, heldDominants, opening }: Writing,
  held: ReadonlyMap<string, Hypothesis>,
): KeyHypothesis {
  const { start, end } = spanOf(run, places);
  const status = end === undefined ? "Open" : "Ended";
  const key = spell(run.key);
  const reasons = [
    reasonOf(run),
    ...heldDominantReasonsOf(run, heldDominants, keyName(key)),
    ...openingReasonsOf(run, keyName(key), opening),
  ];
  const known = held.get(id);
  if (
    known?.kind === "Key" &&
    known.start === start &&
    known.end === end &&
    known.status === status &&
    equals(known.reasons, reasons)
  )
    return known;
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
    reasons,
    key,
    confirmedBy: confirmationHeld(held, id, key, { start, end }),
  };
}

/** That the piece opens on a triad over the key's tonic, for a run from the first segment, with the chord as the hypothesis through which it bears. */
function openingReasonsOf(
  run: KeyRun,
  key: string,
  opening: OpeningChord | undefined,
): readonly Reason[] {
  if (
    opening === undefined ||
    run.first !== 0 ||
    run.key % 12 !== opening.tonic
  )
    return [];
  return [
    {
      condition: `The piece opens on ${opening.label} over its root, the tonic of ${key}.`,
      isMet: true,
      noteIds: [opening.bassNoteId],
      via: opening.chordId,
    },
  ];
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
