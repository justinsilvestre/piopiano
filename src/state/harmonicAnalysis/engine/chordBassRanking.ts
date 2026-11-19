/**
 * Ranking chords and the bass together, as one path whose every step pairs a chord with a reading of the bass under it (see `chordBassStages.ts`).
 * The chord ranking and the bass ranking the rest of the engine reads are this one path seen from each side: the chords it takes and the basses it takes,
 * so that the bass heard and the chord's inversion come from the same reading of the music.
 * A chord or a bass is measured by the best joint path that takes it in, against the best joint path of all, and becomes unlikely by the layer's margin,
 * which prunes the joint search as Temperley prunes his joint search of pitch spelling and roots (2001, p. 158).
 */
import type { Ranking, Segment } from "#state/harmonicAnalysis/analysis.ts";
import {
  basslessCostAt,
  bassStage,
} from "#state/harmonicAnalysis/engine/bassCosts.ts";
import { bassNoteOf } from "#state/harmonicAnalysis/engine/bassHypotheses.ts";
import {
  type BassPart,
  type ChordBassPair,
  type ChordPart,
  chordBassStages,
} from "#state/harmonicAnalysis/engine/chordBassStages.ts";
import { varianceCostsAmong } from "#state/harmonicAnalysis/engine/harmonicVariance.ts";
import { isBeyondHindsight } from "#state/harmonicAnalysis/engine/hindsight.ts";
import {
  type BassHypothesis,
  type ChordHypothesis,
  covers,
  type Hypothesis,
  isLive,
  type Reason,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  changeCostAt,
  chordlessCostAt,
} from "#state/harmonicAnalysis/engine/hypothesisCosts.ts";
import {
  type PathTables,
  pathStartAt,
  pathTables,
  shortfallsOf,
} from "#state/harmonicAnalysis/engine/pathShortfall.ts";
import {
  bestPath,
  pathThrough,
} from "#state/harmonicAnalysis/engine/pathTrace.ts";
import {
  decorationsFinder,
  type Hindsight,
  isYoung,
  MARGINS,
  type RankingStart,
  stageOf,
  TOLERANCE,
  unlikelyConditions,
} from "#state/harmonicAnalysis/engine/ranking.ts";
import { resolutionCostsAmong } from "#state/harmonicAnalysis/engine/resolutionCosts.ts";
import {
  clippedBefore,
  detourAfter,
  joinedPaths,
} from "#state/harmonicAnalysis/engine/settledPath.ts";
import {
  type Heard,
  noteOf,
} from "#state/harmonicAnalysis/observations/heard.ts";
import {
  modulo,
  pitchClassOf,
} from "#state/harmonicAnalysis/observations/pitch.ts";
import { pitchClassesOf } from "#state/harmonicAnalysis/patterns/chord.ts";

/** The dominant lies a perfect fifth, seven semitones, above the tonic. */
const FIFTH = 7;

type Side = "Chord" | "Bass";

const SIDES: readonly Side[] = ["Chord", "Bass"];

/** The chord and bass hypotheses that become unlikely at the latest event, and how the likely ones rank in each layer. */
export function rankChordsAndBasses(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  before: ReadonlyMap<string, Hypothesis>,
  { start, horizon }: Hindsight,
): Readonly<{
  unlikely: readonly Hypothesis[];
  rankings: Readonly<Record<Side, Ranking>>;
  /** Where the ranking starts from at the next event. */
  startAfter: RankingStart | undefined;
}> {
  const first = start?.path.event ?? 0;
  const ranked = (kind: Side) =>
    [...hypotheses.values()].filter(
      (each) =>
        each.kind === kind && isLive(each) && !isBeyondHindsight(each, first),
    );
  const chords = ranked("Chord") as ChordHypothesis[];
  const basses = ranked("Bass") as BassHypothesis[];
  const { stages, pairs } = chordBassStages(
    chordParts(heard, hypotheses, chords),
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
  const pairShortfalls = shortfallsOf(tables);
  const isWithin = (each: Hypothesis) => !isBeyondHindsight(each, horizon);
  const sides = { Chord: chords, Bass: basses } as const;
  const unlikely: Hypothesis[] = [];
  const rankings = Object.fromEntries(
    SIDES.map((side) => {
      const sideOf = sideFinder(pairs, side, hypotheses);
      const best = sideOf(bestPairs);
      const onBest = new Set(best.map((step) => step.id));
      const leastPairs = leastPairsOf(pairs, pairShortfalls, side);
      const shortfallOf = (id: string) =>
        onBest.has(id) ? 0 : (leastPairs.get(id)?.shortfall ?? Infinity);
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
      const alternatives = sides[side]
        .filter(
          (each) => isWithin(each) && !isUnlikely(each) && !onBest.has(each.id),
        )
        .map((each) => ({
          id: each.id,
          shortfall: shortfallOf(each.id),
          detour: detourAfter(
            sideOf(settledPairs),
            sideOf(windowPairs),
            sideOf(throughPair(tables, leastPairs.get(each.id)?.pairId)),
          ),
        }))
        .sort((one, other) => one.shortfall - other.shortfall);
      const ranking: Ranking = { best, alternatives, margin: MARGINS[side] };
      return [side, ranking];
    }),
  ) as Record<Side, Ranking>;
  return {
    unlikely,
    rankings,
    startAfter:
      horizon <= first
        ? start
        : {
            path: pathStartAt(tables, horizon, start?.path),
            settledBest: clippedBefore(bestPairs, horizon),
          },
  };
}

function throughPair(
  tables: PathTables,
  pairId: string | undefined,
): readonly Segment[] {
  return pairId === undefined ? [] : pathThrough(tables, pairId);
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

function chordParts(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  chords: readonly ChordHypothesis[],
): readonly ChordPart[] {
  const context = {
    decorations: decorationsFinder(hypotheses),
    resolutionCostAfter: resolutionCostsAmong(hypotheses),
    varianceCostAfter: varianceCostsAmong(heard, hypotheses),
  };
  return chords.map((chord) => ({
    stage: stageOf(heard, chord, context),
    pitchClasses: pitchClassesOf(chord.chord),
    bassPitchClass: bassNoteOf(heard, hypotheses, chord)?.pitchClass,
  }));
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
