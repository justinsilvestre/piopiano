/**
 * What the analysis of a passage gains at one event, as the work on it reports it event by event.
 * The screen keeps these in an `AnalysisRecord` (see `analysisRecord.ts`), so that nothing it has been told is worked out again.
 * Everything here is plain data, so that it can be sent from a worker to the page.
 */
import type {
  Hypothesis,
  Layer,
  Ranking,
  Revision,
  Segment,
} from "#state/harmonicAnalysis/analysis.ts";
import type { Expectation } from "#state/harmonicAnalysis/engine/expectations/expectation.ts";
import type { Hypothesis as EngineHypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import type { RankedKind } from "#state/harmonicAnalysis/engine/ranking/ranking.ts";

export type EventDelta = Readonly<{
  /** When the event is heard, and what is heard, as in `MusicalEvent`. */
  onset: number;
  heard: string;
  /** Whether the event is the end of the music, as in `MusicalEvent`. */
  isEnd?: true;
  /** The event's revisions of the hypotheses shown, as in `MusicalEvent`. */
  revisions: readonly Revision[];
  /** What the engine holds after the event, with the readings of one bass note joined, as what changed since the event before. */
  held: Held;
  /** The engine's rankings after the event, each with its best path given as the part it shares with the event before and the rest. */
  rankings: Readonly<Partial<Record<RankedKind, RankingDelta>>>;
  /**
   * The hypotheses shown, as the screen describes them, that the event proposed or describes anew, as when a reading of the bass takes in another note.
   * Their `rivals` and `dependsOn` are left out: they are given in `rivals` and `resting`.
   */
  described: readonly Hypothesis[];
  /** What each hypothesis shown rests on after the event, among the hypotheses shown, where that differs from the event before. */
  resting: readonly Entry<readonly string[]>[];
  /**
   * The pairs of hypotheses shown that the event found competing for the first time, apart from those of `UNSENT_RIVALS_LAYER`.
   * The screen works those out when asked (see `numeralRivalRecord.ts`).
   */
  rivals: readonly (readonly [string, string])[];
}>;

/**
 * The layer whose pairs of rivals are not sent: the Roman numerals, which outnumber every other layer's pairs many times over.
 * Hypotheses of this layer compete only with one another.
 */
export const UNSENT_RIVALS_LAYER: Layer = "Function";

/** A key and its value after the event, or `undefined` where the event removed it. */
export type Entry<V> = readonly [key: string, value: V | undefined];

export type Held = Readonly<{
  hypotheses: readonly Entry<EngineHypothesis>[];
  likelihoods: readonly Entry<number>[];
  expectations: readonly Entry<Expectation>[];
}>;

/** A ranking whose best path is given by how many of its first segments equal those of the event before, and the segments after them. */
export type RankingDelta = Omit<Ranking, "best"> &
  Readonly<{ bestKept: number; bestAdded: readonly Segment[] }>;

/** The ranking as a delta from the ranking of the same layer after the event before, if any. */
export function rankingDeltaOf(
  ranking: Ranking,
  before: Ranking | undefined,
): RankingDelta {
  const { best, ...rest } = ranking;
  const kept = keptCount(best, before?.best ?? []);
  return { ...rest, bestKept: kept, bestAdded: best.slice(kept) };
}

/** The ranking the delta describes, given the ranking of the same layer after the event before. */
export function rankingFromDelta(
  delta: RankingDelta,
  before: Ranking | undefined,
): Ranking {
  const { bestKept, bestAdded, ...rest } = delta;
  const kept = (before?.best ?? []).slice(0, bestKept);
  return { ...rest, best: [...kept, ...bestAdded] };
}

/** How many segments at the start of the path are the same as those at the start of the path before. */
function keptCount(
  path: readonly Segment[],
  before: readonly Segment[],
): number {
  let count = 0;
  while (count < path.length && isSame(path[count], before[count])) count++;
  return count;
}

function isSame(first: Segment | undefined, second: Segment | undefined) {
  return (
    first !== undefined &&
    second !== undefined &&
    first.id === second.id &&
    first.from === second.from &&
    first.to === second.to
  );
}
