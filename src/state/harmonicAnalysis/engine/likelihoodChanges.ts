/** The changes of likelihood an event makes: each live hypothesis that became likelier or less likely, with the reason. */
import type { Ranking } from "#state/harmonicAnalysis/analysis.ts";
import { phrasesEndingFinder } from "#state/harmonicAnalysis/engine/cadenceStanding.ts";
import type { Change } from "#state/harmonicAnalysis/engine/changes.ts";
import { supportsAmong } from "#state/harmonicAnalysis/engine/dependence.ts";
import type {
  Hypothesis,
  Reason,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";

/**
 * What makes a hypothesis likelier: one of a ranked layer gains against its rivals by what was just heard, and any other follows what it rests on.
 * A hypothesis becomes likelier where its condition is met, and less likely where it is not.
 */
export const likelihoodConditions = {
  ranked: "The music just heard suits it better than it suits its rivals.",
  resting: "What it rests on has become likelier.",
} as const;

/**
 * A `Strengthened` or `Weakened` change for each hypothesis live before and after the latest event whose likelihood rose or fell at it.
 * A hypothesis of a layer that is not ranked names the hypothesis it rests on whose likelihood moved the same way, where there is one.
 */
export function likelihoodChanges(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  rankings: readonly Ranking[],
  before: ReadonlyMap<string, number>,
  after: ReadonlyMap<string, number>,
): readonly Change[] {
  const rankedIds = new Set(
    rankings.flatMap(({ best, alternatives }) =>
      [...best, ...alternatives].map((each) => each.id),
    ),
  );
  const chords = [...hypotheses.values()].filter(
    (each) => each.kind === "Chord",
  );
  const hasRisen = (id: string): boolean | undefined => {
    const earlier = before.get(id);
    const now = after.get(id);
    return earlier === undefined || now === undefined || now === earlier
      ? undefined
      : now > earlier;
  };
  const phrasesEnding = phrasesEndingFinder(hypotheses);
  const groundMovedWith = (hypothesis: Hypothesis, risen: boolean) =>
    [
      ...supportsAmong(
        (id) => hypotheses.get(id),
        () => chords,
        hypothesis,
      ),
      ...phrasesEnding(hypothesis.id),
    ].find((ground) => hasRisen(ground.id) === risen)?.id;
  return [...after.keys()].flatMap((id): Change[] => {
    const hypothesis = hypotheses.get(id);
    const risen = hasRisen(id);
    if (hypothesis === undefined || risen === undefined) return [];
    const reason = rankedIds.has(id)
      ? rankedReason(risen)
      : groundsReason(risen, groundMovedWith(hypothesis, risen));
    return [
      {
        hypothesisId: id,
        kind: risen ? "Strengthened" : "Weakened",
        reasons: [reason],
      },
    ];
  });
}

function rankedReason(risen: boolean): Reason {
  return {
    condition: likelihoodConditions.ranked,
    isMet: risen,
    noteIds: [],
  };
}

function groundsReason(risen: boolean, via: string | undefined): Reason {
  return {
    condition: likelihoodConditions.resting,
    isMet: risen,
    noteIds: [],
    ...(via === undefined ? {} : { via }),
  };
}
