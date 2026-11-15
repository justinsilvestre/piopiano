/**
 * Interpretations of the whole passage worked out from the analysis's rankings, where it has them.
 * An interpretation takes the best path in each ranked layer, or for an alternative the best path through its root in the root's layer,
 * and then every other hypothesis whose dependence those meet: all of what it rests on, any one of it, or none where it was only suggested.
 * What a hypothesis rests on must hold where the hypothesis does: a numeral needs its key there, not only somewhere in the interpretation.
 * A ground may also lead straight into another that holds there, as the dominant of a cadence leads into the tonic the cadence begins on.
 */
import {
  type Analysis,
  hypothesisOf,
  type Ranking,
  rivalIdsOf,
  type Segment,
  type Span,
} from "#state/harmonicAnalysis/analysis.ts";
import {
  type Belief,
  beliefsAt,
  SET_ASIDE_BELOW,
} from "#state/harmonicAnalysis/belief.ts";
import type { Interpretation } from "#state/harmonicAnalysis/interpretation.ts";

/** The members of an interpretation being built, each with the stretch of the passage it holds for. */
type Members = Map<string, Span>;

/** The interpretations after the event, the best first and then each alternative, least far behind first; undefined without rankings. */
export function rankedInterpretationsAt(
  analysis: Analysis,
  eventIndex: number,
): readonly Interpretation[] | undefined {
  const rankings = analysis.events[eventIndex]?.rankings;
  if (rankings === undefined) return undefined;
  const live = liveBeliefs(analysis, eventIndex);
  const byId = new Map(live.map((belief) => [belief.hypothesis.id, belief]));
  const ranked = Object.values(rankings);
  const rankedIds = new Set(ranked.flatMap(idsRanked));
  const grown = (segments: readonly Segment[]) =>
    new Set(
      closure(
        analysis,
        live,
        rankedIds,
        membersOf(
          analysis,
          eventIndex,
          segments.filter((each) => byId.has(each.id)),
        ),
      ).keys(),
    );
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
                memberIds: grown([...others, ...alternative.path]),
                root,
              },
              shortfall: alternative.shortfall,
            },
          ];
    }),
  );
  return [
    {
      memberIds: grown(ranked.flatMap((ranking) => ranking.best)),
      root: undefined,
    },
    ...alternatives
      .sort((first, second) => first.shortfall - second.shortfall)
      .map((each) => each.interpretation),
  ];
}

/** The hypotheses still live after the event, the best supported first. */
function liveBeliefs(
  analysis: Analysis,
  eventIndex: number,
): readonly Belief[] {
  return beliefsAt(analysis, eventIndex)
    .filter((belief) => belief.support >= SET_ASIDE_BELOW)
    .map((belief, order) => ({ belief, order }))
    .sort((a, b) => b.belief.support - a.belief.support || a.order - b.order)
    .map(({ belief }) => belief);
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
 * The given members, with every live hypothesis that is not itself ranked and whose dependence they meet,
 * the best supported first, and none that is a rival of a member. Adding one can meet another's dependence, so the search repeats.
 */
function closure(
  analysis: Analysis,
  live: readonly Belief[],
  rankedIds: ReadonlySet<string>,
  members: Members,
): Members {
  const found = new Map(members);
  const candidates = live.filter(
    (belief) => !rankedIds.has(belief.hypothesis.id),
  );
  let isGrowing = true;
  while (isGrowing) {
    isGrowing = false;
    for (const belief of candidates)
      if (!found.has(belief.hypothesis.id) && fits(analysis, found, belief)) {
        found.set(belief.hypothesis.id, belief.span);
        isGrowing = true;
      }
  }
  return found;
}

function fits(analysis: Analysis, members: Members, belief: Belief): boolean {
  const { id } = belief.hypothesis;
  const hypothesis = hypothesisOf(analysis, id);
  if (hypothesis === undefined) return false;
  if (rivalIdsOf(analysis, id).some((rival) => members.has(rival)))
    return false;
  const grounds = hypothesis.dependsOn ?? [];
  const holds = (ground: string): boolean => {
    const span = members.get(ground);
    if (span === undefined) return false;
    if (overlaps(span, belief.span)) return true;
    return grounds.some(
      (next) =>
        next !== ground &&
        span.end !== undefined &&
        members.get(next)?.start === span.end &&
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
