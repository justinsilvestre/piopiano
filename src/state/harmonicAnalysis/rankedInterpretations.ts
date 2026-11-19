/**
 * Interpretations of the whole passage worked out from the analysis's rankings, where it has them.
 * An interpretation takes the best path in each ranked layer, or for an alternative the best path through its root in the root's layer,
 * and then every other hypothesis whose dependence those meet: all of what it rests on, any one of it, or none where it was only suggested.
 * What a hypothesis rests on must hold where the hypothesis does: a numeral needs its key there, not only somewhere in the interpretation.
 * A ground may also lead straight into another of its layer that holds there, as the dominant of a cadence leads into the tonic
 * the cadence begins on. A key that ends where a chord begins does not hold for that chord's numeral.
 */
import {
  type Analysis,
  groundIdsAt,
  hypothesisOf,
  type Ranking,
  rankingsAt,
  rivalIdsBy,
  type Segment,
  type Span,
} from "#state/harmonicAnalysis/analysis.ts";
import { type Belief, liveBeliefsAt } from "#state/harmonicAnalysis/belief.ts";
import { pathWithDetour } from "#state/harmonicAnalysis/detour.ts";
import type { Interpretation } from "#state/harmonicAnalysis/interpretation.ts";

/** The members of an interpretation being built, each with the stretch of the passage it holds for. */
type Members = Map<string, Span>;

/** The interpretations after the event, the best first and then each alternative, least far behind first; undefined without rankings. */
export function rankedInterpretationsAt(
  analysis: Analysis,
  eventIndex: number,
): readonly Interpretation[] | undefined {
  const mostLikely = mostLikelyRankedAt(analysis, eventIndex);
  const alternatives = alternativesRankedAt(analysis, eventIndex);
  return mostLikely && alternatives && [mostLikely, ...alternatives];
}

/** The most likely interpretation after the event, from the best path of each ranked layer; undefined without rankings. */
export function mostLikelyRankedAt(
  analysis: Analysis,
  eventIndex: number,
): Interpretation | undefined {
  const grower = growerAt(analysis, eventIndex);
  return (
    grower && {
      memberIds: grower.grown(grower.ranked.flatMap((ranking) => ranking.best)),
      root: undefined,
    }
  );
}

/** The alternative interpretations after the event, one for each alternative of a ranked layer, least far behind first; undefined without rankings. */
export function alternativesRankedAt(
  analysis: Analysis,
  eventIndex: number,
): readonly Interpretation[] | undefined {
  const grower = growerAt(analysis, eventIndex);
  if (grower === undefined) return undefined;
  const { ranked, byId, grown } = grower;
  const alternatives = ranked.flatMap((ranking) =>
    ranking.alternatives.flatMap((alternative) => {
      const root = byId.get(alternative.id);
      const others = ranked.flatMap((each) =>
        each === ranking ? [] : each.best,
      );
      return root === undefined
        ? []
        : [
            {
              interpretation: {
                memberIds: grown([
                  ...others,
                  ...pathWithDetour(ranking.best, alternative.detour),
                ]),
                root,
              },
              shortfall: alternative.shortfall,
            },
          ];
    }),
  );
  return alternatives
    .sort((first, second) => first.shortfall - second.shortfall)
    .map((each) => each.interpretation);
}

/** The rankings after the event, the live beliefs by id, and a way to grow the segments of paths into an interpretation's members. */
function growerAt(analysis: Analysis, eventIndex: number) {
  const rankings = rankingsAt(analysis, eventIndex);
  if (rankings === undefined) return undefined;
  const live = liveBeliefsAt(analysis, eventIndex);
  const byId = new Map(live.map((belief) => [belief.hypothesis.id, belief]));
  const ranked = Object.values(rankings);
  const rankedIds = new Set(ranked.flatMap(idsRanked));
  const candidates = live.filter(
    (belief) => !rankedIds.has(belief.hypothesis.id),
  );
  const grown = (segments: readonly Segment[]) =>
    new Set(
      closure(
        analysis,
        candidates,
        membersOf(
          analysis,
          eventIndex,
          segments.filter((each) => byId.has(each.id)),
        ),
        eventIndex,
      ).keys(),
    );
  return { ranked, byId, grown };
}

function idsRanked(ranking: Ranking): readonly string[] {
  return [
    ...ranking.best.map((each) => each.id),
    ...ranking.alternatives.map((each) => each.id),
  ];
}

/** The segments of paths as members, each holding from the onset of its first event to the onset of the event after its last, if heard yet. */
function membersOf(
  analysis: Analysis,
  eventIndex: number,
  segments: readonly Segment[],
): Members {
  const onsetOf = (event: number) =>
    event > eventIndex ? undefined : analysis.events[event]?.onset;
  return new Map(
    segments.map((each) => [
      each.id,
      { start: onsetOf(each.from) ?? 0, end: onsetOf(each.to) },
    ]),
  );
}

/**
 * The given members, with every candidate whose dependence they meet, the likeliest first, and none that competes with a member over the same music.
 * The candidates are the live hypotheses that are not themselves ranked, each resting on what it rests on after the event, with the rivals found by then.
 * Adding one can meet another's dependence, so the search repeats.
 */
function closure(
  analysis: Analysis,
  candidates: readonly Belief[],
  members: Members,
  eventIndex: number,
): Members {
  const found = new Map(members);
  let isGrowing = true;
  while (isGrowing) {
    isGrowing = false;
    for (const belief of candidates) {
      const { id } = belief.hypothesis;
      if (found.has(id)) continue;
      if (isRuledOut(analysis, eventIndex, found, belief)) continue;
      if (!fits(analysis, eventIndex, found, belief)) continue;
      found.set(id, belief.span);
      isGrowing = true;
    }
  }
  return found;
}

/**
 * Whether a member is a rival of the hypothesis where the two hold together.
 * Two hypotheses found competing once stay rivals, though their spans may since have come apart, as when a chord is heard to end sooner.
 * Such a member leaves the hypothesis out only where it still holds over some of the same music.
 */
function isRuledOut(
  analysis: Analysis,
  eventIndex: number,
  members: Members,
  belief: Belief,
): boolean {
  return rivalIdsBy(analysis, belief.hypothesis.id, eventIndex).some(
    (rival) => {
      const span = members.get(rival);
      return span !== undefined && overlaps(span, belief.span);
    },
  );
}

/** Whether the members meet the dependence of a hypothesis that no member rules out. */
function fits(
  analysis: Analysis,
  eventIndex: number,
  members: Members,
  belief: Belief,
): boolean {
  const { id } = belief.hypothesis;
  const hypothesis = hypothesisOf(analysis, id);
  if (hypothesis === undefined) return false;
  const grounds = groundIdsAt(analysis, eventIndex, id);
  const layerOf = (ground: string) => hypothesisOf(analysis, ground)?.layer;
  const holds = (ground: string): boolean => {
    const span = members.get(ground);
    if (span === undefined) return false;
    if (overlaps(span, belief.span)) return true;
    return grounds.some(
      (next) =>
        next !== ground &&
        span.end !== undefined &&
        members.get(next)?.start === span.end &&
        layerOf(next) === layerOf(ground) &&
        holds(next),
    );
  };
  switch (hypothesis.dependence ?? "All") {
    case "All":
      return grounds.every(holds);
    case "Any":
      return grounds.length === 0 || grounds.some(holds);
    case "Suggested":
      return true;
  }
}

function overlaps(first: Span, second: Span): boolean {
  const endsAfter = (span: Span, time: number) =>
    span.end === undefined || span.end > time;
  return endsAfter(first, second.start) && endsAfter(second, first.start);
}
