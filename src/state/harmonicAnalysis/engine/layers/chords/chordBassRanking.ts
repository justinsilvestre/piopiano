/**
 * Ranking chords and the bass together, as one path whose every step pairs a chord with a reading of the bass under it (see `chordBassStages.ts`).
 * The chord ranking and the bass ranking the rest of the engine reads are this one path seen from each side: the chords it takes and the basses it takes,
 * so that the bass heard and the chord's inversion come from the same reading of the music.
 * A bass is measured by the best joint path that takes it in, against the best joint path of all, and becomes unlikely by the layer's margin,
 * which prunes the joint search as Temperley prunes his joint search of pitch spelling and roots (2001, p. 159).
 * A chord is measured the same way, less what the bass its path takes falls behind, up to the bass's own margin:
 * each system keeps its own rules in Temperley's joint ranking (pp. 157–158), so a rival reading of the bass brings its own chords,
 * which are as likely as they are over that bass, while the bass row says how likely the bass is.
 * The bass that the best joint path through a chord holds under it is the chord's bass, which gives its inversion at each place.
 */
import type { Ranking, Segment } from "#state/harmonicAnalysis/analysis.ts";
import {
  type BassHypothesis,
  type ChordHypothesis,
  covers,
  type Hypothesis,
  isLive,
  isOfferedBehind,
  type Reason,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  basslessCostAt,
  bassStage,
} from "#state/harmonicAnalysis/engine/layers/chords/bassCosts.ts";
import {
  type BassPart,
  type ChordBassPair,
  type ChordPart,
  chordBassStages,
} from "#state/harmonicAnalysis/engine/layers/chords/chordBassStages.ts";
import { varianceCostsAmong } from "#state/harmonicAnalysis/engine/layers/chords/harmonicVariance.ts";
import { inKeyOrder } from "#state/harmonicAnalysis/engine/layers/chords/keyQualityTies.ts";
import { leadingToneCostsAmong } from "#state/harmonicAnalysis/engine/layers/chords/leadingToneContext.ts";
import {
  bassDoubtsOf,
  bassDoubtsSetRight,
  isDoubtedInRootPosition,
  isRootPositionSetRightBy,
} from "#state/harmonicAnalysis/engine/layers/chords/openingDoubts.ts";
import {
  resolutionCostsAmong,
  resolvesAugmentedSixthAsSixFour,
  resolvesSixFour,
} from "#state/harmonicAnalysis/engine/layers/chords/resolutionCosts.ts";
import { sameRootTiesBehind } from "#state/harmonicAnalysis/engine/layers/chords/sameRootTies.ts";
import {
  keyOnPathAt,
  keysCoveringFinder,
} from "#state/harmonicAnalysis/engine/layers/keys/keysCovering.ts";
import {
  type Heard,
  noteOf,
  previousInPart,
  soundingAt,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import {
  modulo,
  pitchClassOf,
} from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import { isBeyondHindsight } from "#state/harmonicAnalysis/engine/ranking/hindsight.ts";
import {
  changeCostAt,
  chordlessCostAt,
} from "#state/harmonicAnalysis/engine/ranking/hypothesisCosts.ts";
import { HALVING_SHORTFALLS } from "#state/harmonicAnalysis/engine/ranking/likelihood.ts";
import {
  type PathTables,
  pathStartAt,
  pathTables,
  shortfallsOf,
} from "#state/harmonicAnalysis/engine/ranking/pathShortfall.ts";
import {
  bestPath,
  pathThrough,
} from "#state/harmonicAnalysis/engine/ranking/pathTrace.ts";
import {
  decorationsFinder,
  isYoung,
  MARGINS,
  type RankingStart,
  stageOf,
  TOLERANCE,
  unlikelyConditions,
} from "#state/harmonicAnalysis/engine/ranking/ranking.ts";
import {
  clippedBefore,
  detourAfter,
  joinedPaths,
} from "#state/harmonicAnalysis/engine/ranking/settledPath.ts";
import {
  type Chord,
  pitchClassesOf,
} from "#state/harmonicAnalysis/patterns/chord.ts";
import type { Key } from "#state/harmonicAnalysis/patterns/key.ts";

/** The dominant lies a perfect fifth, seven semitones, above the tonic. */
const FIFTH = 7;

type Side = "Chord" | "Bass";

/** The note heard as the bass under a chord from an event on, or none. */
export type BassStretch = Readonly<{
  from: number;
  noteId: number | undefined;
}>;

/** The chord a joint path takes right after another, the event it takes it from, and the note it holds in the bass there, or none. */
export type ChordAfter = Readonly<{
  chordId: string;
  from: number;
  noteId: number | undefined;
}>;

const SIDES: readonly Side[] = ["Chord", "Bass"];

/** Where the joint ranking starts from: as a layer's ranking does, with the settled part of its best path seen from each side. */
export type JointStart = RankingStart &
  Readonly<{ settledSides: Readonly<Record<Side, readonly Segment[]>> }>;

/** How far back the joint ranking weighs the music, and the best path of keys as the key layer now ranks them. */
export type JointSetting = Readonly<{
  start: JointStart | undefined;
  horizon: number;
  keyPath: readonly Segment[];
}>;

/** The chord and bass hypotheses that become unlikely at the latest event, and how the likely ones rank in each layer. */
export function rankChordsAndBasses(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  before: ReadonlyMap<string, Hypothesis>,
  { start, horizon, keyPath }: JointSetting,
): Readonly<{
  unlikely: readonly Hypothesis[];
  rankings: Readonly<Record<Side, Ranking>>;
  /** For each chord ranked and kept, the bass the best joint path through it holds under it, from where the chord begins and where the bass changes. */
  bassesUnderChords: ReadonlyMap<string, readonly BassStretch[]>;
  /** For each of those chords that the same path has left, the chord it takes next and the bass it holds under that chord as it begins. */
  chordsAfter: ReadonlyMap<string, ChordAfter>;
  /** Where the ranking starts from at the next event. */
  startAfter: JointStart | undefined;
  /** The chords that stand behind a reading of their root they tie with (see `sameRootTies.ts`). */
  tiedBehind: ReadonlySet<string>;
}> {
  const first = start?.path.event ?? 0;
  const ranked = (kind: Side) =>
    [...hypotheses.values()].filter(
      (each) =>
        each.kind === kind &&
        isLive(each) &&
        !isOfferedBehind(each) &&
        !isBeyondHindsight(each, first),
    );
  const keysAt = keysHeardAtFinder(hypotheses, keyPath);
  const soundingIn = soundingFinder(heard);
  const chords = inKeyOrder(
    ranked("Chord") as ChordHypothesis[],
    soundingIn,
    (event) => keysAt(event).likeliest,
  );
  const basses = ranked("Bass") as BassHypothesis[];
  const { stages, pairs } = chordBassStages(
    chordParts(heard, hypotheses, chords, keysAt),
    basses.map((each) => bassPart(heard, each)),
    {
      changeCostAt: (event) => changeCostAt(heard, event),
      basslessCostAt: (event) => basslessCostAt(heard, event),
      chordlessCostAt: (event) => chordlessCostAt(heard, event),
      isTonicOrDominantAt: tonicsAndDominantsFinder(hypotheses),
    },
  );
  const tables = pathTables(
    stages,
    heard.eventIndex,
    (event) => chordlessCostAt(heard, event) + basslessCostAt(heard, event),
    start?.path,
  );
  const settledPairs = start?.settledBest ?? [];
  const windowPairs = bestPath(tables);
  const bestPairs = joinedPaths(settledPairs, windowPairs);
  // The settled part of the best path is seen from each side once, as the music passes the horizon, rather than again at every event.
  const sidesOfBest = Object.fromEntries(
    SIDES.map((side) => {
      const settled = start?.settledSides[side] ?? [];
      const window = sideFinder(pairs, side, hypotheses)(windowPairs);
      return [side, { settled, window, best: joinedPaths(settled, window) }];
    }),
  ) as Record<
    Side,
    Readonly<Record<"settled" | "window" | "best", readonly Segment[]>>
  >;
  const pairShortfalls = shortfallsOf(tables);
  const isWithin = (each: Hypothesis) => !isBeyondHindsight(each, horizon);
  const sides = { Chord: chords, Bass: basses } as const;
  const unlikely: Hypothesis[] = [];
  let tiedBehind: ReadonlySet<string> = new Set();
  const throughChords = new Map<string, readonly Segment[]>();
  const bassSideOf = sideFinder(pairs, "Bass", hypotheses);
  const bassShortfallOf = ownShortfallFinder(
    pairs,
    pairShortfalls,
    sidesOfBest.Bass.best,
  );
  // How far the bass a path takes falls behind: that of its least likely reading of the bass, up to the margin beyond which that bass is set aside.
  const bassLineShortfallOf = (through: readonly Segment[]) =>
    Math.min(
      MARGINS.Bass,
      Math.max(
        0,
        ...bassSideOf(through).map((step) => bassShortfallOf(step.id)),
      ),
    );
  const rankings = Object.fromEntries(
    SIDES.map((side) => {
      const sideOf = sideFinder(pairs, side, hypotheses);
      const {
        best,
        settled: settledSide,
        window: windowSide,
      } = sidesOfBest[side];
      const onBest = new Set(best.map((step) => step.id));
      const leastPairs = leastPairsOf(pairs, pairShortfalls, side);
      const ownShortfallOf = (id: string) =>
        onBest.has(id) ? 0 : (leastPairs.get(id)?.shortfall ?? Infinity);
      const knownShortfalls = new Map<string, number>();
      const shortfallOf = (id: string) => {
        const joint = ownShortfallOf(id);
        if (side === "Bass" || joint === 0 || joint === Infinity) return joint;
        const known = knownShortfalls.get(id);
        if (known !== undefined) return known;
        const through =
          throughChords.get(id) ??
          throughPair(tables, leastPairs.get(id)?.pairId);
        throughChords.set(id, through);
        const found = Math.max(0, joint - bassLineShortfallOf(through));
        knownShortfalls.set(id, found);
        return found;
      };
      const isUnlikely = (each: Hypothesis) =>
        isWithin(each) &&
        shortfallOf(each.id) > MARGINS[side] + TOLERANCE &&
        before.has(each.id) &&
        !isYoung(heard, each);
      const reason: Reason = {
        condition: unlikelyConditions[side],
        isMet: false,
        isFinding: true,
        noteIds: [],
      };
      for (const each of sides[side].filter(isUnlikely))
        unlikely.push({ ...each, status: "Unlikely", reasons: [reason] });
      // A chord tied with a reading of its root that leads it stands one halving of likelihood behind that reading.
      const behindTies =
        side === "Chord"
          ? sameRootTiesBehind(
              chords.filter(isWithin),
              soundingIn,
              (id) => onBest.has(id),
              (id) => shortfallOf(id) <= TOLERANCE,
            )
          : new Set<string>();
      if (side === "Chord") tiedBehind = behindTies;
      const alternatives = sides[side]
        .filter(
          (each) => isWithin(each) && !isUnlikely(each) && !onBest.has(each.id),
        )
        .map((each) => {
          const through =
            throughChords.get(each.id) ??
            throughPair(tables, leastPairs.get(each.id)?.pairId);
          if (side === "Chord") throughChords.set(each.id, through);
          return {
            id: each.id,
            shortfall:
              shortfallOf(each.id) +
              (behindTies.has(each.id) ? HALVING_SHORTFALLS.Chord : 0),
            detour: detourAfter(settledSide, windowSide, sideOf(through)),
          };
        })
        .sort((one, other) => one.shortfall - other.shortfall);
      const ranking: Ranking = { best, alternatives, margin: MARGINS[side] };
      return [side, ranking];
    }),
  ) as Record<Side, Ranking>;
  const isSetAside = new Set(unlikely.map((each) => each.id));
  const bassesUnderChords = new Map<string, readonly BassStretch[]>();
  const chordsAfter = new Map<string, ChordAfter>();
  const under = bassesUnderFinder(pairs, hypotheses);
  const windowPairsByChord = stepsByChord(pairs, windowPairs);
  const afterOnWindow = chordsAfterOn(pairs, hypotheses, windowPairs);
  for (const chord of chords) {
    if (isSetAside.has(chord.id)) continue;
    // A chord on the best path is heard over its bass there; the ranking weighs only the music since the settled part of the path.
    const through = throughChords.get(chord.id);
    const path = through ?? windowPairsByChord.get(chord.id) ?? [];
    const found = under(path, chord.id);
    if (found.length > 0) bassesUnderChords.set(chord.id, found);
    const after =
      through === undefined
        ? afterOnWindow.get(chord.id)
        : chordsAfterOn(pairs, hypotheses, through).get(chord.id);
    if (after !== undefined) chordsAfter.set(chord.id, after);
  }
  return {
    unlikely,
    rankings,
    bassesUnderChords,
    chordsAfter,
    tiedBehind,
    startAfter:
      horizon <= first
        ? start
        : {
            path: pathStartAt(tables, horizon, start?.path),
            settledBest: clippedBefore(bestPairs, horizon),
            settledSides: {
              Chord: clippedBefore(sidesOfBest.Chord.best, horizon),
              Bass: clippedBefore(sidesOfBest.Bass.best, horizon),
            },
          },
  };
}

/** The steps of a joint path, by the chord each takes. */
function stepsByChord(
  pairs: ReadonlyMap<string, ChordBassPair>,
  path: readonly Segment[],
): ReadonlyMap<string, readonly Segment[]> {
  const found = new Map<string, Segment[]>();
  for (const step of path) {
    const chordId = (pairs.get(step.id) ?? pairOfId(step.id)).chordId;
    if (chordId === undefined) continue;
    const steps = found.get(chordId) ?? [];
    steps.push(step);
    found.set(chordId, steps);
  }
  return found;
}

function throughPair(
  tables: PathTables,
  pairId: string | undefined,
): readonly Segment[] {
  return pairId === undefined ? [] : pathThrough(tables, pairId);
}

/** Finds the bass a joint path holds under a chord where it takes the chord: the note of each reading of the bass, and none past a reading's end. */
function bassesUnderFinder(
  pairs: ReadonlyMap<string, ChordBassPair>,
  hypotheses: ReadonlyMap<string, Hypothesis>,
): (path: readonly Segment[], chordId: string) => readonly BassStretch[] {
  return (path, chordId) => {
    const found: BassStretch[] = [];
    const add = (from: number, noteId: number | undefined) => {
      if (found.at(-1)?.noteId !== noteId) found.push({ from, noteId });
    };
    for (const step of path) {
      const pair = pairs.get(step.id) ?? pairOfId(step.id);
      if (pair.chordId !== chordId) continue;
      const bass = hypotheses.get(pair.bassId ?? "");
      if (bass?.kind !== "Bass") {
        add(step.from, undefined);
        continue;
      }
      add(step.from, bass.noteId);
      if (bass.end !== undefined && bass.end < step.to)
        add(bass.end, undefined);
    }
    return found;
  };
}

/** For each chord a joint path takes and then leaves for another, the chord it takes next and the note of the bass it holds there, if any. */
function chordsAfterOn(
  pairs: ReadonlyMap<string, ChordBassPair>,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  path: readonly Segment[],
): ReadonlyMap<string, ChordAfter> {
  const found = new Map<string, ChordAfter>();
  path.forEach((step, index) => {
    const following = path[index + 1];
    if (following === undefined || following.from !== step.to) return;
    const { chordId } = pairs.get(step.id) ?? pairOfId(step.id);
    const next = pairs.get(following.id) ?? pairOfId(following.id);
    if (chordId === undefined || next.chordId === undefined) return;
    if (next.chordId === chordId) return;
    const bass = hypotheses.get(next.bassId ?? "");
    found.set(chordId, {
      chordId: next.chordId,
      from: following.from,
      noteId: bass?.kind === "Bass" ? bass.noteId : undefined,
    });
  });
  return found;
}

/** Finds each bass's own shortfall: none on the best path, and otherwise that of the pair that takes it in with the least. */
function ownShortfallFinder(
  pairs: ReadonlyMap<string, ChordBassPair>,
  shortfalls: ReadonlyMap<string, number>,
  best: readonly Segment[],
): (id: string) => number {
  const onBest = new Set(best.map((step) => step.id));
  const least = leastPairsOf(pairs, shortfalls, "Bass");
  return (id) => (onBest.has(id) ? 0 : (least.get(id)?.shortfall ?? 0));
}

/** For each chord or bass, the pair that takes it in with the least shortfall, and that shortfall. */
function leastPairsOf(
  pairs: ReadonlyMap<string, ChordBassPair>,
  shortfalls: ReadonlyMap<string, number>,
  side: Side,
): ReadonlyMap<string, Readonly<{ pairId: string; shortfall: number }>> {
  const found = new Map<string, { pairId: string; shortfall: number }>();
  for (const [pairId, pair] of pairs) {
    const id = side === "Chord" ? pair.chordId : pair.bassId;
    const shortfall = shortfalls.get(pairId) ?? Infinity;
    if (id === undefined) continue;
    const known = found.get(id);
    if (known === undefined || shortfall < known.shortfall)
      found.set(id, { pairId, shortfall });
  }
  return found;
}

/**
 * Turns a joint path into the path of one side: the chords it takes, or the basses it takes, each for as long as the path keeps it.
 * A bass is taken only up to where its span ends, since the path goes on without one until it takes up the next.
 */
function sideFinder(
  pairs: ReadonlyMap<string, ChordBassPair>,
  side: Side,
  hypotheses: ReadonlyMap<string, Hypothesis>,
): (path: readonly Segment[]) => readonly Segment[] {
  return (path) => {
    const segments: Segment[] = [];
    for (const step of path) {
      const pair = pairs.get(step.id) ?? pairOfId(step.id);
      const id = side === "Chord" ? pair.chordId : pair.bassId;
      if (id === undefined) continue;
      const end = side === "Bass" ? hypotheses.get(id)?.end : undefined;
      const to = end === undefined ? step.to : Math.min(step.to, end);
      if (to <= step.from) continue;
      const last = segments.at(-1);
      if (last?.id === id && last.to === step.from)
        segments[segments.length - 1] = { ...last, to };
      else segments.push({ id, from: step.from, to });
    }
    return segments;
  };
}

/** The pair a joint stage's id names, for a stage no longer ranked, which is known only by its id. */
function pairOfId(id: string): ChordBassPair {
  const [chordId = "", bassId = ""] = id.split("&");
  return {
    chordId: chordId === "" ? undefined : chordId,
    bassId: bassId === "" ? undefined : bassId,
  };
}

/**
 * The ranking's parts for the chords. The doubts that depend on the keys are judged against the keys the key layer now hears at the chord's start,
 * as the resolution of a dominant is (see `resolutionCosts.ts`), so a key the key search dates back to the chord's start counts there.
 */
function chordParts(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  chords: readonly ChordHypothesis[],
  keysAt: (event: number) => KeysHeardAt,
): readonly ChordPart[] {
  const context = {
    decorations: decorationsFinder(hypotheses),
    resolutionCostAfter: resolutionCostsAmong(hypotheses),
    varianceCostAfter: varianceCostsAmong(heard, hypotheses),
    leadingToneCostAfter: leadingToneCostsAmong(heard, hypotheses),
  };
  const chordsById = new Map<string, Chord>(
    chords.map((each) => [each.id, each.chord]),
  );
  return chords.map((chord) => {
    const keys = keysAt(chord.start);
    return {
      stage: stageOf(heard, chord, context),
      pitchClasses: pitchClassesOf(chord.chord),
      bassDoubtCostOf: bassDoubtCostFinder(heard, hypotheses, chord, keys),
      doubtSetRightBy: isDoubtedInRootPosition(chord.chord, keys.covering)
        ? setRightFinder(heard, chord, chordsById)
        : undefined,
      resolvesSixFour: (sixFour) => {
        const before = chordsById.get(sixFour.stage.id);
        return before !== undefined && resolvesSixFour(before, chord.chord);
      },
      resolvesAugmentedSixth: (augmentedSixth) => {
        const before = chordsById.get(augmentedSixth.stage.id);
        return (
          before !== undefined &&
          resolvesAugmentedSixthAsSixFour(before, chord.chord)
        );
      },
    };
  });
}

/** Finds the pitch classes sounding over a chord's span so far. */
function soundingFinder(
  heard: Heard,
): (chord: ChordHypothesis) => ReadonlySet<number> {
  return (chord) => {
    const found = new Set<number>();
    const to = Math.min(chord.end ?? Infinity, heard.eventIndex + 1);
    for (let event = chord.start; event < to; event++)
      for (const note of soundingAt(heard, event)) found.add(note.pitchClass);
    return found;
  };
}

/** The keys heard at a chord's start: those whose spans cover it, and the likeliest, the one the best path of keys takes there. */
type KeysHeardAt = Readonly<{
  covering: readonly Key[];
  likeliest: Key | undefined;
}>;

/** Finds the keys the key layer now hears at an event, once for each event asked about. */
function keysHeardAtFinder(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  keyPath: readonly Segment[],
): (event: number) => KeysHeardAt {
  const coveringAt = keysCoveringFinder(hypotheses);
  const known = new Map<number, KeysHeardAt>();
  return (event) => {
    const found = known.get(event) ?? {
      covering: coveringAt(event).map((each) => each.key),
      likeliest: keyOnPathAt(hypotheses, keyPath, event),
    };
    known.set(event, found);
    return found;
  };
}

/**
 * What the chord's doubts that depend on its bass cost over each reading of the bass: each as much as one more change of chord where the chord begins,
 * as its other doubts cost (see `doubtCostOf`), less those of its doubts the bass sets right. A bass is newly placed where it is struck within the chord, rather than held or struck again from before it.
 */
function bassDoubtCostFinder(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  chord: ChordHypothesis,
  keys: KeysHeardAt,
): (bass: BassPart) => number {
  const notes = chord.memberIds.flatMap((id) => noteOf(heard, id) ?? []);
  const doubt = changeCostAt(heard, chord.start);
  const isDoubted = isDoubtedInRootPosition(chord.chord, keys.covering);
  return (bass) => {
    const reading = hypotheses.get(bass.stage.id);
    const note =
      reading?.kind === "Bass" ? noteOf(heard, reading.noteId) : undefined;
    if (note === undefined) return 0;
    const isNew =
      note.eventIndex >= chord.start &&
      previousInPart(heard, note)?.midi !== note.midi;
    const doubts =
      bassDoubtsOf(chord.chord, notes, note, isNew).length +
      (isDoubted && isOverRoot(chord, bass) ? 1 : 0) -
      bassDoubtsSetRight(heard, chord, keys.likeliest, note.pitchClass);
    return doubts * doubt;
  };
}

/**
 * Finds what of the chord's doubt in root position the chord after it gives back: all of it,
 * where the path hears the chord over its root and the chord after it sets the doubt right.
 */
function setRightFinder(
  heard: Heard,
  chord: ChordHypothesis,
  chordsById: ReadonlyMap<string, Chord>,
): (bass: BassPart, next: ChordPart) => number {
  const doubt = changeCostAt(heard, chord.start);
  return (bass, next) => {
    const following = chordsById.get(next.stage.id);
    return isOverRoot(chord, bass) &&
      following !== undefined &&
      isRootPositionSetRightBy(chord.chord, following)
      ? doubt
      : 0;
  };
}

/** Whether the reading of the bass is the chord's root. */
function isOverRoot(chord: ChordHypothesis, bass: BassPart): boolean {
  return bass.pitchClass === pitchClassesOf(chord.chord)[0];
}

function bassPart(heard: Heard, bass: BassHypothesis): BassPart {
  return {
    stage: bassStage(heard, bass),
    pitchClass: noteOf(heard, bass.noteId)?.pitchClass,
  };
}

/** Whether a pitch class is the tonic or the dominant of a key hypothesis that is live at the event. */
function tonicsAndDominantsFinder(
  hypotheses: ReadonlyMap<string, Hypothesis>,
): (pitchClass: number, event: number) => boolean {
  const keys = [...hypotheses.values()].flatMap((each) =>
    each.kind === "Key" && isLive(each) ? [each] : [],
  );
  const known = new Map<string, boolean>();
  return (pitchClass, event) => {
    const key = `${pitchClass}:${event}`;
    const found =
      known.get(key) ??
      keys.some((each) => {
        const tonic = pitchClassOf(each.key.tonic);
        return (
          covers(each, event) &&
          (pitchClass === tonic || pitchClass === modulo(tonic + FIFTH, 12))
        );
      });
    known.set(key, found);
    return found;
  };
}
