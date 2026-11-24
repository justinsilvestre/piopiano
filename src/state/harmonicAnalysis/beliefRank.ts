/** How each reading stands next to the others after an event, for the word the screen puts on it. */
import {
  type Analysis,
  likelihoodsAt,
  rankingsAt,
  rivalIdsBy,
} from "#state/harmonicAnalysis/analysis.ts";
import { type Belief, beliefIn } from "#state/harmonicAnalysis/belief.ts";
import { likelihoodBehind } from "#state/harmonicAnalysis/engine/ranking/likelihood.ts";
import { mostLikelyInterpretationAt } from "#state/harmonicAnalysis/interpretation.ts";
import {
  type Band,
  bandOfShare,
} from "#state/harmonicAnalysis/likelihoodBand.ts";
import {
  type Place,
  placesOf,
} from "#state/harmonicAnalysis/shortfallByPlace.ts";

/**
 * Where the analysis works out likelihoods, `MostLikely` for a reading at full likelihood, and otherwise `Close`, `Behind`, or `FarBehind` by its likelihood.
 * Where it does not, `MostLikely` for a reading of the most likely way of hearing the passage, and otherwise the band of its likelihood
 * as a share of its likeliest rival's. A key weighed by place is `SetAside` where it falls beyond its margin.
 */
export type Rank = Band | "SetAside";

/**
 * Finds the rank of a reading held after the given event.
 * Likelihoods the analysis works out already compare each reading with its rivals, so there a reading is ranked by its own likelihood alone.
 * A key the analysis weighs by place is ranked at one event of its span: the one given, or else the latest heard.
 */
export function rankFinder(
  analysis: Analysis,
  eventIndex: number,
): (belief: Belief, place?: number) => Rank {
  const worksOutLikelihoods = likelihoodsAt(analysis, eventIndex) !== undefined;
  const mostLikelyIds = worksOutLikelihoods
    ? undefined
    : mostLikelyInterpretationAt(analysis, eventIndex)?.memberIds;
  const rivalsOf = liveRivalFinder(analysis, eventIndex);
  const placeFinder = keyPlaceFinder(analysis, eventIndex);
  return (belief, place) => {
    const byPlace = placeFinder(belief, place);
    if (byPlace !== undefined) return byPlace.rank;
    if (worksOutLikelihoods) return rankOfLikelihood(belief.likelihood);
    if (mostLikelyIds?.has(belief.hypothesis.id)) return "MostLikely";
    const upAgainst = Math.max(
      belief.likelihood,
      ...rivalsOf(belief).map((rival) => rival.likelihood),
    );
    return bandOfShare(upAgainst === 0 ? 0 : belief.likelihood / upAgainst);
  };
}

/** The rank of a likelihood the analysis works out: the most likely at full likelihood, which the benchmark counts as preferred. */
function rankOfLikelihood(likelihood: number): Rank {
  return likelihood >= 1 - FULL_TOLERANCE
    ? "MostLikely"
    : bandOfShare(likelihood);
}

/** How far short of full a likelihood may fall and still count as full, the same tolerance as the benchmark's. */
const FULL_TOLERANCE = 1e-6;

/** How a key stands at one place of its span: its rank there and its likelihood there. */
export type RankAtPlace = Readonly<{
  place: Place;
  rank: Rank;
  likelihood: number;
}>;

/** The ranks of a key at each place of its span, after the given event, where the analysis weighs it by place. */
export function keyRanksByPlace(
  analysis: Analysis,
  eventIndex: number,
  id: string,
): readonly RankAtPlace[] | undefined {
  const ranking = rankingsAt(analysis, eventIndex)?.Key;
  const places = ranking && placesOf(ranking, id);
  return places?.map((place) => {
    const likelihood = place.isTaken
      ? 1
      : likelihoodBehind(place.shortfall, "Key");
    return { place, likelihood, rank: rankAtPlace(place, likelihood) };
  });
}

/** A key is up against full likelihood at each place, as likelihoods worked out by place already compare it with its rivals there. */
function rankAtPlace(place: Place, likelihood: number): Rank {
  if (place.isTaken) return "MostLikely";
  return place.isOutranked ? "SetAside" : bandOfShare(likelihood);
}

/** Finds how a key stands at the given event of its span, or at the latest heard, where the analysis weighs it by place. */
function keyPlaceFinder(
  analysis: Analysis,
  eventIndex: number,
): (belief: Belief, place?: number) => RankAtPlace | undefined {
  return (belief, event = latestPlaceOf(analysis, eventIndex, belief)) =>
    keyRanksByPlace(analysis, eventIndex, belief.hypothesis.id)?.find(
      ({ place }) => place.from <= event && event < place.to,
    );
}

/** The latest event heard by the given one that lies in the belief's span. */
function latestPlaceOf(
  analysis: Analysis,
  eventIndex: number,
  belief: Belief,
): number {
  const end = belief.span.end ?? Number.POSITIVE_INFINITY;
  for (let event = eventIndex; event > 0; event--)
    if ((analysis.events[event]?.onset ?? 0) < end - TOLERANCE) return event;
  return 0;
}

const TOLERANCE = 1 / 1024;

/** Finds the live readings held after the event that cannot hold together with a given one. */
function liveRivalFinder(
  analysis: Analysis,
  eventIndex: number,
): (belief: Belief) => readonly Belief[] {
  return (belief) =>
    rivalIdsBy(analysis, belief.hypothesis.id, eventIndex).flatMap((id) => {
      const rival = beliefIn(analysis, id, eventIndex);
      return rival?.standing === "Live" ? [rival] : [];
    });
}
