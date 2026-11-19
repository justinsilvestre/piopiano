/** What the analysis page says in words about the chosen hypothesis: what it rests on and competes with, and its story so far. */
import { compare } from "#core/compare.ts";
import {
  type Analysis,
  dependentIdsAt,
  groundIdsAt,
  type Hypothesis,
  hypothesisOf,
  rivalIdsOf,
} from "#state/harmonicAnalysis/analysis.ts";
import {
  type Belief,
  beliefsAt,
  type Change,
  heardUntil,
  historyOf,
  likelihoodIn,
  spanUntil,
} from "#state/harmonicAnalysis/belief.ts";
import type { Rank } from "#state/harmonicAnalysis/beliefRank.ts";
import { spanLabel } from "#state/harmonicAnalysis/position.ts";
import { droppedStretchesOf } from "#state/page/harmonicAnalysisDroppedKeys.ts";
import { interpretationFollowed } from "#state/page/harmonicAnalysisInterpretations.ts";
import { rankShownFinder } from "#state/page/harmonicAnalysisLanePlacement.ts";
import {
  lastHeardFirst,
  lastRuledOutFirst,
  nearestFirst,
} from "#state/page/harmonicAnalysisRelated.ts";

export type Details = Readonly<{
  hypothesis: Hypothesis;
  /** Absent while the hypothesis has not been proposed yet at the current event. */
  held: Held | undefined;
  /** For a key, the music it was offered for at first and has been dropped from since, with why it was offered and where it was dropped. */
  dropped: readonly Readonly<{ place: string; reason: string }>[];
}>;

export type Held = Readonly<{
  belief: Belief;
  /** How the hypothesis stands next to the others, for the word that says how likely it is. */
  rank: Rank;
  place: string;
  /** Its revisions so far, oldest first. */
  history: readonly Change[];
  /**
   * The hypotheses proposed so far that it takes for granted, that take it for granted, those over the music heard last first,
   * and that it competes with, each name once and the likeliest first.
   */
  restsOn: readonly Belief[];
  carries: readonly Belief[];
  rivals: readonly Belief[];
  /** The rivals the notes have ruled out, each name once and those ruled out last first. */
  ruledOut: readonly Belief[];
}>;

export function detailsOf(
  analysis: Analysis,
  eventIndex: number,
  chosenId: string | undefined,
): Details | undefined {
  const hypothesis =
    chosenId === undefined ? undefined : hypothesisOf(analysis, chosenId);
  if (hypothesis === undefined) return undefined;
  const beliefs = beliefsAt(analysis, eventIndex);
  const belief = beliefs.find((each) => each.hypothesis.id === hypothesis.id);
  const among = (ids: readonly string[]) =>
    namedOnce(beliefs.filter((each) => ids.includes(each.hypothesis.id)));
  return {
    hypothesis,
    dropped: droppedStretchesOf(analysis, eventIndex, hypothesis.id),
    held: belief && {
      belief,
      rank: rankShownFinder(
        analysis,
        eventIndex,
        interpretationFollowed(analysis, eventIndex, chosenId)?.memberIds,
      )(belief),
      place: spanLabel(
        analysis,
        spanUntil(belief.span, heardUntil(analysis, eventIndex)),
      ),
      history: historyOf(analysis, hypothesis.id, eventIndex),
      restsOn: among(groundIdsAt(analysis, eventIndex, hypothesis.id)),
      carries: lastHeardFirst(
        among(dependentIdsAt(analysis, eventIndex, hypothesis.id)),
      ),
      rivals: nearestFirst(
        among(rivalIdsOf(analysis, hypothesis.id)).filter(
          (each) => each.standing !== "RuledOut",
        ),
      ),
      ruledOut: lastRuledOutFirst(
        analysis,
        eventIndex,
        among(rivalIdsOf(analysis, hypothesis.id)).filter(
          (each) => each.standing === "RuledOut",
        ),
      ),
    },
  };
}

/**
 * The beliefs with each reading named once: of those with the same name in the same row that begin together, such as one chord
 * read with several endings, only the one that stands best, and of those the likeliest. They keep the order given.
 */
function namedOnce(beliefs: readonly Belief[]): readonly Belief[] {
  const best = new Map<string, Belief>();
  const nameOf = ({ hypothesis, span }: Belief) =>
    JSON.stringify([hypothesis.layer, hypothesis.label, span.start]);
  const orderOf = (belief: Belief) =>
    [STANDING_ORDER[belief.standing], -belief.likelihood] as const;
  for (const belief of beliefs) {
    const known = best.get(nameOf(belief));
    if (known === undefined || compare(orderOf(belief), orderOf(known)) < 0)
      best.set(nameOf(belief), belief);
  }
  return beliefs.filter((belief) => best.get(nameOf(belief)) === belief);
}

const STANDING_ORDER = { Live: 0, SetAside: 1, RuledOut: 2 } as const;

/**
 * How likely a hypothesis was after each event from the one that proposed it to the given one, as points of a chart:
 * the index of each event that changed its likelihood, and the likelihood from then until the next point.
 */
export function likelihoodCurve(
  analysis: Analysis,
  hypothesisId: string,
  eventIndex: number,
): readonly (readonly [eventIndex: number, likelihood: number])[] {
  const points: (readonly [number, number])[] = [];
  for (let index = 0; index <= eventIndex; index++) {
    const likelihood = likelihoodIn(analysis, hypothesisId, index);
    if (likelihood !== undefined && likelihood !== points.at(-1)?.[1])
      points.push([index, likelihood]);
  }
  const last = points.at(-1);
  return last === undefined ? [] : [...points, [eventIndex + 1, last[1]]];
}
