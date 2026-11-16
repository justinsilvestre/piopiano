/**
 * Whether a cadence stands as the goal of a phrase. Both books define a cadence as the end of a phrase
 * (Kostka, Payne & Almén, p. 147; Burstein & Straus, p. 112), so a cadence takes part in the analysis only while a likely phrase ends with it.
 * One that no likely phrase ends with is set aside, and comes back when such a phrase does.
 * An evaded cadence ends no phrase, since the music goes on past it (Burstein & Straus, p. 176), so it stands by its chords alone.
 */
import {
  type CadenceHypothesis,
  type Hypothesis,
  isLive,
  type Reason,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { ofKinds } from "#state/harmonicAnalysis/engine/revision.ts";
import {
  cadenceConditions,
  phrase,
} from "#state/harmonicAnalysis/patterns/cadence.ts";

/** Whether the hypothesis is a cadence set aside because no likely phrase ends with it. */
export function isWaitingForPhrase(hypothesis: Hypothesis): boolean {
  return (
    hypothesis.kind === "Cadence" &&
    hypothesis.status === "Unlikely" &&
    hypothesis.reasons.some(
      (each) => each.condition === cadenceConditions.endsPhrase,
    )
  );
}

/** The cadences whose standing the phrases change: those that no likely phrase ends with any more, set aside, and those that one ends with again, brought back. */
export function cadencesFollowingPhrases(
  hypotheses: ReadonlyMap<string, Hypothesis>,
): readonly CadenceHypothesis[] {
  const all = ofKinds(hypotheses, ["Cadence", "Phrase"]);
  const ended = new Set(
    all.flatMap((each) =>
      each.kind === "Phrase" && each.pattern === phrase && isLive(each)
        ? each.cadenceIds
        : [],
    ),
  );
  return all.flatMap((each): readonly CadenceHypothesis[] => {
    if (each.kind !== "Cadence" || each.cadence === "Evaded") return [];
    if (isLive(each) && !ended.has(each.id))
      return [{ ...each, status: "Unlikely", reasons: [reason(false)] }];
    return isWaitingForPhrase(each) && ended.has(each.id)
      ? [
          {
            ...each,
            status: each.end === undefined ? "Open" : "Ended",
            reasons: [reason(true)],
          },
        ]
      : [];
  });
}

function reason(isMet: boolean): Reason {
  return { condition: cadenceConditions.endsPhrase, isMet, noteIds: [] };
}
