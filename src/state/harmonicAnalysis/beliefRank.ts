/** How each reading stands next to the others after an event, for the word the screen puts on it. */
import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";
import { numberingOf } from "#state/harmonicAnalysis/analysisNumbering.ts";
import { type Belief, beliefsAt } from "#state/harmonicAnalysis/belief.ts";
import { interpretationsAt } from "#state/harmonicAnalysis/interpretation.ts";

/**
 * `MostLikely` for a reading of the most likely way of hearing the passage. Any other reading is `Close`, `Behind`, or `FarBehind`
 * by its likelihood as a share of the likelihood it is up against.
 */
export type Rank = "MostLikely" | "Close" | "Behind" | "FarBehind";

/** A reading with at least this share of the likelihood it is up against is close, and one with at least the second share is behind. */
const CLOSE_FROM = 0.7;
const BEHIND_FROM = 0.4;

/**
 * Finds the rank of a reading held after the given event. A reading is up against its likeliest live rival,
 * or against full likelihood where the analysis works out likelihoods, since those already compare each reading with its rivals.
 */
export function rankFinder(
  analysis: Analysis,
  eventIndex: number,
): (belief: Belief) => Rank {
  const mostLikelyIds = interpretationsAt(analysis, eventIndex)[0]?.memberIds;
  const worksOutLikelihoods =
    analysis.events[eventIndex]?.likelihoods !== undefined;
  const rivalsOf = liveRivalFinder(analysis, eventIndex);
  return (belief) => {
    if (mostLikelyIds?.has(belief.hypothesis.id)) return "MostLikely";
    const upAgainst = Math.max(
      worksOutLikelihoods ? 1 : 0,
      belief.likelihood,
      ...rivalsOf(belief).map((rival) => rival.likelihood),
    );
    const share = upAgainst === 0 ? 0 : belief.likelihood / upAgainst;
    if (share >= CLOSE_FROM) return "Close";
    return share >= BEHIND_FROM ? "Behind" : "FarBehind";
  };
}

/** Finds the live readings held after the event that cannot hold together with a given one. */
function liveRivalFinder(
  analysis: Analysis,
  eventIndex: number,
): (belief: Belief) => readonly Belief[] {
  const numbering = numberingOf(analysis);
  const liveByNumber = new Map(
    beliefsAt(analysis, eventIndex)
      .filter((belief) => belief.standing === "Live")
      .map((belief) => [numbering.numberOf.get(belief.hypothesis.id), belief]),
  );
  return (belief) => {
    const number = numbering.numberOf.get(belief.hypothesis.id) ?? -1;
    return [...(numbering.rivals[number] ?? [])].flatMap(
      (rival) => liveByNumber.get(rival) ?? [],
    );
  };
}
