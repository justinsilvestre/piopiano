/**
 * Whether a cadence stands as the goal of a phrase. Both books define a cadence as the end of a phrase
 * (Kostka, Payne & Almén, p. 147; Burstein & Straus, p. 112), so a cadence takes part in the analysis only while a likely phrase ends with it.
 * One that no likely phrase ends with is set aside, and comes back when such a phrase does.
 * While one does, the cadence meets the whole of its definition, and the condition names one such phrase as the hypothesis it is met through.
 * An evaded cadence ends no phrase, since the music goes on past it (Burstein & Straus, p. 176), so it stands by its chords alone.
 */
import {
  type CadenceHypothesis,
  type Hypothesis,
  isLive,
  type Reason,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  dependentsOf,
  ofKinds,
} from "#state/harmonicAnalysis/engine/revision.ts";
import {
  cadenceConditions,
  cadenceFit,
  phrase,
} from "#state/harmonicAnalysis/patterns/cadence.ts";

/** Whether the hypothesis is a cadence set aside because no likely phrase ends with it. */
export function isWaitingForPhrase(hypothesis: Hypothesis): boolean {
  return (
    hypothesis.kind === "Cadence" &&
    hypothesis.status === "Unlikely" &&
    hypothesis.reasons.some(
      (each) =>
        each.condition === cadenceConditions.endsPhrase &&
        !each.isMet &&
        each.isPending !== true,
    )
  );
}

/** Whether the hypothesis is a cadence that a likely phrase has been found to end with. */
export function isKnownAsGoal(hypothesis: Hypothesis): boolean {
  return (
    hypothesis.kind === "Cadence" &&
    hypothesis.reasons.some(
      (each) => each.condition === cadenceConditions.endsPhrase && each.isMet,
    )
  );
}

/** The cadences whose standing the phrases change: those that no likely phrase ends with any more, set aside, and those that one ends with again, brought back. */
export function cadencesFollowingPhrases(
  hypotheses: ReadonlyMap<string, Hypothesis>,
): readonly CadenceHypothesis[] {
  const phrasesEnding = phrasesEndingFinder(hypotheses);
  return ofKinds(hypotheses, ["Cadence"]).flatMap(
    (each): readonly CadenceHypothesis[] => {
      if (each.kind !== "Cadence" || each.cadence === "Evaded") return [];
      const [ending] = phrasesEnding(each.id);
      const isEnded = ending !== undefined;
      const others = each.reasons.filter(
        (one) => one.condition !== cadenceConditions.endsPhrase,
      );
      if (isLive(each) && !isEnded)
        return [
          {
            ...each,
            status: "Unlikely",
            fit: cadenceFit(each.cadence),
            reasons: [...others, reason(undefined)],
          },
        ];
      if (!isEnded || isKnownAsGoal(each)) return [];
      return isLive(each) || isWaitingForPhrase(each)
        ? [
            {
              ...each,
              status: each.end === undefined ? "Open" : "Ended",
              fit: 1,
              reasons: [...others, reason(ending)],
            },
          ]
        : [];
    },
  );
}

/**
 * For a cadence by id, the live phrases, settled or not, that end with it. A cadence is as likely as the likeliest of them,
 * however likely its chords are.
 */
export function phrasesEndingFinder(
  hypotheses: ReadonlyMap<string, Hypothesis>,
): (cadenceId: string) => readonly Hypothesis[] {
  return (cadenceId) =>
    dependentsOf(hypotheses, cadenceId).flatMap((id) => {
      const each = hypotheses.get(id);
      return each?.kind === "Phrase" &&
        each.pattern === phrase &&
        isLive(each) &&
        each.cadenceIds.includes(cadenceId)
        ? [each]
        : [];
    });
}

/** The cadence's phrase condition, met through the phrase that ends with it, if one does. */
function reason(ending: Hypothesis | undefined): Reason {
  return ending === undefined
    ? { condition: cadenceConditions.endsPhrase, isMet: false, noteIds: [] }
    : {
        condition: cadenceConditions.endsPhrase,
        isMet: true,
        noteIds: [],
        via: ending.id,
      };
}
