/**
 * Ranking the phrase hypotheses taking part in the analysis, and finding those that rivals account for so much better
 * that they become unlikely, with what the joint ranking of chords and the bass shares with it (see `chordBassRanking.ts`). The layers built on them, such as Roman numerals, cadences, and periods, are built only from likely hypotheses.
 * An unlikely hypothesis is ranked again only once one of its conditions for reevaluation is met (see `reevaluation.ts`).
 * A hypothesis stays likely at the event it opens at, and while its span began less than a beat ago, so that its next notes have a say.
 * A phrase is the exception: it opens with its cadence already heard, and is found unlikely at once if it is.
 */

import type { Ranking, Segment } from "#state/harmonicAnalysis/analysis.ts";
import {
  type ChordHypothesis,
  type GroupingHypothesis,
  type Hypothesis,
  isLive,
  isOfferedBehind,
  type Reason,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { varianceCostsAmong } from "#state/harmonicAnalysis/engine/layers/chords/harmonicVariance.ts";
import { leadingToneCostsAmong } from "#state/harmonicAnalysis/engine/layers/chords/leadingToneContext.ts";
import { resolutionCostsAmong } from "#state/harmonicAnalysis/engine/layers/chords/resolutionCosts.ts";
import {
  isClosedUnit,
  isUnderWay,
} from "#state/harmonicAnalysis/engine/layers/phrases/groupingLevels.ts";
import {
  type Heard,
  lastEventHeard,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { beatLengthOf } from "#state/harmonicAnalysis/engine/observations/metricWeight.ts";
import { isBeyondHindsight } from "#state/harmonicAnalysis/engine/ranking/hindsight.ts";
import {
  chordlessCostAt,
  chordStage,
  phraselessCostAt,
  phraseStage,
} from "#state/harmonicAnalysis/engine/ranking/hypothesisCosts.ts";
import type { PathStart } from "#state/harmonicAnalysis/engine/ranking/pathCosts.ts";
import {
  leastOf,
  pathStartAt,
  pathTables,
  shortfallsOf,
} from "#state/harmonicAnalysis/engine/ranking/pathShortfall.ts";
import type { Stage } from "#state/harmonicAnalysis/engine/ranking/pathStage.ts";
import {
  bestPath,
  pathThrough,
} from "#state/harmonicAnalysis/engine/ranking/pathTrace.ts";
import {
  clippedBefore,
  detourAfter,
  joinedPaths,
} from "#state/harmonicAnalysis/engine/ranking/settledPath.ts";
import {
  beginningAt,
  dependentsOf,
  ofKinds,
} from "#state/harmonicAnalysis/engine/revision.ts";
import { chordId } from "#state/harmonicAnalysis/patterns/chord.ts";

/** How far behind the best path the best path through a hypothesis may fall before it becomes unlikely, in the units of `hypothesisCosts.ts`.
 * The size of each margin is a choice, not from a source or from theory. It sets how many readings stay offered.
 * Cadenced groups are given the phrases' margin, which is a choice as well. */
export const MARGINS = {
  Bass: 2,
  Chord: 2,
  Phrase: 2,
  CadencedGroup: 2,
} as const;

/** A shortfall this little past the margin is at the margin, since sums of fractions may differ in their last digits. */
export const TOLERANCE = 1e-9;

export const unlikelyConditions = {
  Bass: "Another note suits the bass better here: one on a stronger beat, one lower, or one still sounding.",
  Chord:
    "Another way of dividing the music into chords leaves fewer notes outside its chords, changes chord on stronger beats, or lets a dominant go on to its tonic.",
  Phrase:
    "Another way of dividing the music into phrases gives phrases nearer four or eight measures long, with cadences on stronger beats, and starts a new phrase where the opening comes back after a cadence.",
  CadencedGroup:
    "Another way of grouping the phrases under structural cadences gives groups nearer four or eight measures long, with cadences on stronger beats, and starts a new group where the opening comes back after such a cadence.",
} as const;

/** The layers ranked here. */
export type PathRankedKind = keyof typeof MARGINS;

/** The layers whose hypotheses are ranked: those ranked here, and keys, which the key layer ranks (see `keyLayer.ts`). */
export type RankedKind = PathRankedKind | "Key";

/** Whether the hypothesis is unlikely because rival hypotheses account for the music much better, rather than through what it rests on. */
export function isOutranked(hypothesis: Hypothesis): boolean {
  return (
    hypothesis.status === "Unlikely" &&
    hypothesis.reasons.some((each) => OUTRANKING.has(each.condition))
  );
}

const OUTRANKING: ReadonlySet<string> = new Set(
  Object.values(unlikelyConditions),
);

/**
 * Where a layer's ranking starts from at an event: the least cost of a path up to the start of the engine's hindsight in each state,
 * and the best path before it, as they stood when the music passed the horizon.
 */
export type RankingStart = Readonly<{
  path: PathStart;
  settledBest: readonly Segment[];
}>;

/** How far back the ranking weighs the music: where it starts from, if anywhere but the first event, and the start of the hindsight now. */
export type Hindsight = Readonly<{
  start: RankingStart | undefined;
  horizon: number;
}>;

const WHOLE_PASSAGE: Hindsight = { start: undefined, horizon: 0 };

/**
 * The bass, chord, or phrase hypotheses that become unlikely at the latest event, and how the likely ones rank.
 * The paths are weighed from the start of the engine's hindsight; a hypothesis that ended before it is no longer ranked, and keeps its likelihood.
 */
export function rankLayer(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  before: ReadonlyMap<string, Hypothesis>,
  kind: PathRankedKind,
  { start, horizon }: Hindsight = WHOLE_PASSAGE,
): Readonly<{
  unlikely: readonly Hypothesis[];
  ranking: Ranking;
  /** Whether the hypothesis is likely at the event: whether the best path through it there falls behind the best path by no more than the layer's margin. */
  isLikelyAt: (id: string, event: number) => boolean;
  /** How far the best path that takes the hypothesis in at the event falls behind the best path of all; infinitely far where it cannot. */
  shortfallAt: (id: string, event: number) => number;
  /** Where the ranking starts from at the next event. */
  startAfter: RankingStart | undefined;
}> {
  const first = start?.path.event ?? 0;
  const ranked = ofKinds(hypotheses, [kind]).filter(
    (each) => isRanked(each, kind) && isLive(each),
  );
  const live = ranked.filter((each) => !isBeyondHindsight(each, first));
  // A hypothesis that ended before the start is no longer ranked, whether or not the engine still lists it.
  const isSettled = (id: string) => {
    const each = hypotheses.get(id);
    return (
      each !== undefined &&
      isRanked(each, kind) &&
      isLive(each) &&
      isBeyondHindsight(each, first)
    );
  };
  const decorations = decorationsFinder(hypotheses);
  const context = {
    decorations,
    resolutionCostAfter: resolutionCostsAmong(hypotheses),
    varianceCostAfter: varianceCostsAmong(heard, hypotheses),
    leadingToneCostAfter: leadingToneCostsAmong(heard, hypotheses),
    cadenceIdsOf: (id: string) => {
      const unit = hypotheses.get(id);
      return unit?.kind === kind &&
        (kind === "Phrase" || kind === "CadencedGroup")
        ? (unit as GroupingHypothesis).cadenceIds
        : [];
    },
  };
  const tables = pathTables(
    live.map((each) => stageOf(heard, each, context)),
    lastEventHeard(heard),
    (event) => gapCostAt(heard, event, kind),
    start?.path,
  );
  const settledBest = start?.settledBest ?? [];
  const windowBest = bestPath(tables);
  const best = joinedPaths(settledBest, windowBest);
  // A hypothesis the best path takes in, before the start or after it, falls behind it by nothing. A unit of grouping is taken whole,
  // so one that the best path took in before the start is measured, from the start on, by the best path through it.
  const isGrouping = kind === "Phrase" || kind === "CadencedGroup";
  const onBest = new Set(
    (isGrouping ? windowBest : best).map((step) => step.id),
  );
  const shortfalls = new Map(
    [...shortfallsOf(tables)].map(([id, shortfall]) => [
      id,
      onBest.has(id) ? 0 : shortfall,
    ]),
  );
  const isWithin = (each: Hypothesis) => !isBeyondHindsight(each, horizon);
  // A unit of grouping opens only once its cadence is heard, so it is weighed at once; any other hypothesis waits for the notes after it opens.
  const isUnlikely = (each: Hypothesis) =>
    isWithin(each) &&
    (shortfalls.get(each.id) ?? 0) > MARGINS[kind] + TOLERANCE &&
    (isGrouping || (before.has(each.id) && !isYoung(heard, each)));
  const reason: Reason = {
    condition: unlikelyConditions[kind],
    isMet: false,
    isFinding: true,
    noteIds: [],
  };
  const settledSegments = segmentsById(settledBest);
  const indexOf = new Map(live.map((each, index) => [each.id, index]));
  const least = leastOf(tables);
  // A hypothesis no longer ranked is taken as likely wherever it is asked about, as it was when the music passed the horizon,
  // and so is one where the best path before the start takes it in.
  const shortfallAt = (id: string, event: number) => {
    const taken = settledSegments.get(id) ?? [];
    if (taken.some((each) => each.from <= event && event < each.to)) return 0;
    if (isSettled(id)) return 0;
    const index = indexOf.get(id) ?? -1;
    const at = Math.max(event, first);
    return tables.forwardAt(at, index) + tables.backwardAt(at, index) - least;
  };
  const isLikelyAt = (id: string, event: number) =>
    shortfallAt(id, event) <= MARGINS[kind] + TOLERANCE;
  const alternatives = live
    .filter(
      (each) => isWithin(each) && !isUnlikely(each) && !onBest.has(each.id),
    )
    .map((each) => ({
      id: each.id,
      shortfall: shortfalls.get(each.id) ?? 0,
      detour: detourAfter(
        settledBest,
        windowBest,
        pathThrough(tables, each.id),
      ),
    }))
    .sort((one, other) => one.shortfall - other.shortfall);
  return {
    isLikelyAt,
    shortfallAt,
    unlikely: live.filter(isUnlikely).map((each) => ({
      ...each,
      status: "Unlikely",
      reasons: [reason],
      ...(each.kind === "Phrase" || each.kind === "CadencedGroup"
        ? { shortfallSetAside: shortfalls.get(each.id) }
        : {}),
    })),
    ranking: {
      best,
      alternatives,
      margin: MARGINS[kind],
    },
    startAfter:
      horizon <= first
        ? start
        : {
            path: pathStartAt(tables, horizon, start?.path),
            settledBest: clippedBefore(best, horizon),
          },
  };
}

/** The segments of the path, by the id of the hypothesis each takes in. */
function segmentsById(
  path: readonly Segment[],
): ReadonlyMap<string, readonly Segment[]> {
  const found = new Map<string, Segment[]>();
  for (const segment of path)
    found.set(segment.id, [...(found.get(segment.id) ?? []), segment]);
  return found;
}

/**
 * Phrases are ranked as single phrases, heard to their cadence or under way: pairs, periods, and their parts are built from the phrases kept.
 * Cadenced groups are ranked likewise, heard to their cadence or under way.
 */
export function isRanked(hypothesis: Hypothesis, kind: RankedKind): boolean {
  if (hypothesis.kind !== kind) return false;
  if (hypothesis.kind !== "Phrase" && hypothesis.kind !== "CadencedGroup")
    return true;
  return isClosedUnit(hypothesis) || isUnderWay(hypothesis);
}

/** What the stages of a layer are worked out from besides the hypotheses of the layer themselves. */
export type StageContext = Readonly<{
  decorations: (chord: ChordHypothesis) => ReadonlySet<number>;
  resolutionCostAfter: (
    chord: ChordHypothesis,
    entryCost: number,
  ) => (previousId: string) => number;
  varianceCostAfter: (chord: ChordHypothesis) => (previousId: string) => number;
  leadingToneCostAfter: (
    chord: ChordHypothesis,
  ) => (previousId: string) => number;
  /** The cadences that end the unit of grouping with the given id, for the stages that may follow only certain units. None for the chords. */
  cadenceIdsOf?: (unitId: string) => readonly string[];
}>;

export function stageOf(
  heard: Heard,
  hypothesis: Hypothesis,
  {
    decorations,
    resolutionCostAfter,
    varianceCostAfter,
    leadingToneCostAfter,
    cadenceIdsOf,
  }: StageContext,
): Stage {
  if (hypothesis.kind === "Chord") {
    const stage = chordStage(heard, hypothesis, decorations(hypothesis));
    const resolution = resolutionCostAfter(hypothesis, stage.entryCost);
    const variance = varianceCostAfter(hypothesis);
    const leadingTone = leadingToneCostAfter(hypothesis);
    return {
      ...stage,
      linkCostAfter: (previousId) =>
        resolution(previousId) + variance(previousId) + leadingTone(previousId),
    };
  }
  if (hypothesis.kind === "Phrase" || hypothesis.kind === "CadencedGroup")
    return phraseStage(heard, hypothesis, cadenceIdsOf);
  throw new Error(`No ranking for ${hypothesis.kind}.`);
}

function gapCostAt(heard: Heard, event: number, kind: PathRankedKind): number {
  if (kind === "Chord") return chordlessCostAt(heard, event);
  return phraselessCostAt();
}

export function isYoung(heard: Heard, hypothesis: Hypothesis): boolean {
  const start = heard.events[hypothesis.start];
  if (start === undefined) return true;
  return heard.time - start.onset < beatLengthOf(start.timeSignature);
}

/**
 * Finds the notes confirmed as embellishing tones of a chord. A chord read with another ending decorates the same notes,
 * so the notes are those of every chord that begins where it does with the same chord. Some of them may have settled,
 * so they are found through the chords they rest on.
 */
export function decorationsFinder(
  hypotheses: ReadonlyMap<string, Hypothesis>,
): (chord: ChordHypothesis) => ReadonlySet<number> {
  const known = new Map<string, ReadonlySet<number>>();
  return (chord) => {
    const key = familyKey(chord);
    const found =
      known.get(key) ??
      new Set(
        beginningAt(hypotheses, "Chord", [chord.start])
          .filter(
            (each) =>
              each.kind === "Chord" &&
              !isOfferedBehind(each) &&
              familyKey(each) === key,
          )
          .flatMap((each) =>
            dependentsOf(hypotheses, each.id).flatMap((id) => {
              const tone = hypotheses.get(id);
              return tone?.kind === "Embellishment" && tone.status === "Ended"
                ? [tone.noteId]
                : [];
            }),
          ),
      );
    known.set(key, found);
    return found;
  };
}

function familyKey(chord: ChordHypothesis): string {
  return `${chord.start}:${chordId(chord.chord)}`;
}
