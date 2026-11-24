/** Which bars the screen sets in heavier type: those of the readings its words call likeliest among their rivals. */
import { type Analysis, rivalIdsBy } from "#state/harmonicAnalysis/analysis.ts";
import {
  type Belief,
  beliefIn,
  compareByLikelihood,
} from "#state/harmonicAnalysis/belief.ts";
import type { Rank } from "#state/harmonicAnalysis/beliefRank.ts";

/**
 * Finds whether a reading leads after the event: whether no rival proposed by then stands ahead of it.
 * `rankOf` gives the rank the screen words each reading by.
 */
export function leaderFinder(
  analysis: Analysis,
  eventIndex: number,
  rankOf: (belief: Belief) => Rank,
): (belief: Belief) => boolean {
  return (belief) =>
    rivalIdsBy(analysis, belief.hypothesis.id, eventIndex).every((id) => {
      const rival = beliefIn(analysis, id, eventIndex);
      return rival === undefined || !standsAhead(rival, belief, rankOf);
    });
}

/**
 * Whether a rival stands ahead of a reading: its word calls it likelier, or the two share a word and the rival is likelier,
 * or as likely and fits its pattern better.
 */
export function standsAhead(
  rival: Belief,
  reading: Belief,
  rankOf: (belief: Belief) => Rank,
): boolean {
  const byWord =
    RANK_ORDER.indexOf(rankOf(rival)) - RANK_ORDER.indexOf(rankOf(reading));
  return byWord === 0 ? compareByLikelihood(rival, reading) < 0 : byWord < 0;
}

/** The ranks from the one whose word calls a reading likeliest down. */
const RANK_ORDER: readonly Rank[] = [
  "MostLikely",
  "Close",
  "Behind",
  "FarBehind",
  "SetAside",
];
