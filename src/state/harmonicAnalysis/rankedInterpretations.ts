/**
 * Interpretations of the whole passage worked out from the analysis's rankings, where it has them.
 * An interpretation takes the best path in each ranked layer, or for an alternative the best path through its root in the root's layer,
 * and then every other hypothesis whose dependence those meet: one of each group of what it rests on (see `groundGroups.ts`).
 * What a hypothesis rests on must hold where the hypothesis does: a numeral needs its key there, not only somewhere in the interpretation.
 * A ground may also lead straight into another of its layer that holds there, as the dominant of a cadence leads into the tonic
 * the cadence begins on. A key that ends where a chord begins does not hold for that chord's numeral.
 */
import {
  type Analysis,
  type Ranking,
  rankingsAt,
  type Segment,
  type Span,
} from "#state/harmonicAnalysis/analysis.ts";
import { liveBeliefsAt } from "#state/harmonicAnalysis/belief.ts";
import { pathWithDetour } from "#state/harmonicAnalysis/detour.ts";
import type { Interpretation } from "#state/harmonicAnalysis/interpretation.ts";
import {
  interpretationClosure,
  type Members,
} from "#state/harmonicAnalysis/interpretationClosure.ts";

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
      interpretationClosure(
        analysis,
        eventIndex,
        candidates,
        membersOf(
          analysis,
          eventIndex,
          segments.filter((each) => byId.has(each.id)),
        ),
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

/**
 * The segments of paths as members, each holding from the onset of its first event to the onset of the event after its last, if heard yet.
 * A hypothesis a path takes more than once holds over each of its segments.
 */
function membersOf(
  analysis: Analysis,
  eventIndex: number,
  segments: readonly Segment[],
): Members {
  const onsetOf = (event: number) =>
    event > eventIndex ? undefined : analysis.events[event]?.onset;
  const members = new Map<string, Span[]>();
  for (const each of segments) {
    const spans = members.get(each.id) ?? [];
    spans.push({ start: onsetOf(each.from) ?? 0, end: onsetOf(each.to) });
    members.set(each.id, spans);
  }
  return members;
}
