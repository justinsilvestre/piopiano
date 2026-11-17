/** The changes of likelihood an event makes: each live hypothesis that became likelier or less likely, with the reason. */
import type { Ranking } from "#state/harmonicAnalysis/analysis.ts";
import { phrasesEndingFinder } from "#state/harmonicAnalysis/engine/cadenceStanding.ts";
import type { Change } from "#state/harmonicAnalysis/engine/changes.ts";
import { supportsAmong } from "#state/harmonicAnalysis/engine/dependence.ts";
import type {
  Hypothesis,
  Reason,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { rankedFindings } from "#state/harmonicAnalysis/engine/rankingFindings.ts";
import { bandOfLikelihood } from "#state/harmonicAnalysis/likelihoodBand.ts";

/**
 * What makes a hypothesis likelier: one of a ranked layer gains against its rivals by what was just heard, and any other follows what it rests on.
 * Each is a finding, stated as it holds: that the hypothesis gained, or that it lost.
 */
export const likelihoodConditions = {
  ranked: rankedFindings.risen,
  rankedFallen: rankedFindings.fallen,
  resting: "What it rests on has become likelier.",
  restingFallen: "What it rests on has become less likely.",
} as const;

/**
 * A `Strengthened` or `Weakened` change for each hypothesis live before and after the latest event whose likelihood rose or fell at it
 * into another band of likelihood (see `likelihoodBand.ts`).
 * A hypothesis of a layer that is not ranked names the hypothesis it rests on whose likelihood moved the same way, where there is one.
 */
export function likelihoodChanges(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  rankings: readonly Ranking[],
  before: ReadonlyMap<string, number>,
  after: ReadonlyMap<string, number>,
  /** The finding behind the gain or loss of a hypothesis of a ranked layer, where the notes just heard tell it. */
  explain?: (hypothesis: Hypothesis, risen: boolean) => Reason,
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
  const hasChangedBand = (id: string) =>
    bandOfLikelihood(before.get(id) ?? 0) !==
    bandOfLikelihood(after.get(id) ?? 0);
  return [...after.keys()].flatMap((id): Change[] => {
    const hypothesis = hypotheses.get(id);
    const risen = hasRisen(id);
    if (hypothesis === undefined || risen === undefined || !hasChangedBand(id))
      return [];
    const reason = rankedIds.has(id)
      ? (explain?.(hypothesis, risen) ?? rankedReason(risen))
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
    condition: risen
      ? likelihoodConditions.ranked
      : likelihoodConditions.rankedFallen,
    isMet: risen,
    isFinding: true,
    noteIds: [],
  };
}

function groundsReason(risen: boolean, via: string | undefined): Reason {
  return {
    condition: risen
      ? likelihoodConditions.resting
      : likelihoodConditions.restingFallen,
    isMet: risen,
    isFinding: true,
    noteIds: [],
    ...(via === undefined ? {} : { via }),
  };
}
