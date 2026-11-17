/** How each reading stands next to the others after an event, for the word the screen puts on it. */
import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";
import { numberingOf } from "#state/harmonicAnalysis/analysisNumbering.ts";
import { type Belief, beliefsAt } from "#state/harmonicAnalysis/belief.ts";
import { likelihoodBehind } from "#state/harmonicAnalysis/engine/likelihood.ts";
import { interpretationsAt } from "#state/harmonicAnalysis/interpretation.ts";
import {
  type Place,
  placesOf,
} from "#state/harmonicAnalysis/shortfallByPlace.ts";

/**
 * `MostLikely` for a reading of the most likely way of hearing the passage. Any other reading is `Close`, `Behind`, or `FarBehind`
 * by its likelihood as a share of the likelihood it is up against. A key weighed by place is `SetAside` where it falls beyond its margin.
 */
export type Rank = "MostLikely" | "Close" | "Behind" | "FarBehind" | "SetAside";

/** A reading with at least this share of the likelihood it is up against is close, and one with at least the second share is behind. */
const CLOSE_FROM = 0.7;
const BEHIND_FROM = 0.4;

/**
 * Finds the rank of a reading held after the given event. A reading is up against its likeliest live rival,
 * or against full likelihood where the analysis works out likelihoods, since those already compare each reading with its rivals.
 * A key the analysis weighs by place is ranked at one event of its span: the one given, or else the latest heard.
 */
export function rankFinder(
  analysis: Analysis,
  eventIndex: number,
): (belief: Belief, place?: number) => Rank {
  const mostLikelyIds = interpretationsAt(analysis, eventIndex)[0]?.memberIds;
  const worksOutLikelihoods =
    analysis.events[eventIndex]?.likelihoods !== undefined;
  const rivalsOf = liveRivalFinder(analysis, eventIndex);
  const placeFinder = keyPlaceFinder(analysis, eventIndex);
  return (belief, place) => {
    const byPlace = placeFinder(belief, place);
    if (byPlace !== undefined) return byPlace.rank;
    if (mostLikelyIds?.has(belief.hypothesis.id)) return "MostLikely";
    const upAgainst = Math.max(
      worksOutLikelihoods ? 1 : 0,
      belief.likelihood,
      ...rivalsOf(belief).map((rival) => rival.likelihood),
    );
    return rankOfShare(upAgainst === 0 ? 0 : belief.likelihood / upAgainst);
  };
}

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
  const ranking = analysis.events[eventIndex]?.rankings?.Key;
  const places = ranking && placesOf(ranking, id);
  return places?.map((place) => {
    const likelihood = place.isTaken
      ? 1
      : likelihoodBehind(place.shortfall, ranking?.margin ?? 1);
    return { place, likelihood, rank: rankAtPlace(place, likelihood) };
  });
}

/** A key is up against full likelihood at each place, as likelihoods worked out by place already compare it with its rivals there. */
function rankAtPlace(place: Place, likelihood: number): Rank {
  if (place.isTaken) return "MostLikely";
  return place.isOutranked ? "SetAside" : rankOfShare(likelihood);
}

function rankOfShare(share: number): Rank {
  if (share >= CLOSE_FROM) return "Close";
  return share >= BEHIND_FROM ? "Behind" : "FarBehind";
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
