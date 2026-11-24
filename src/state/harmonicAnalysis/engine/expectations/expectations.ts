/**
 * The expectations the hypotheses raise, and what each event did with them.
 * Every expectation ever raised is kept, with its answers, so that a way of hearing can be asked what it left open and what was answered.
 * An expectation whose reading is set aside while it is open is dropped, and comes back if the reading does (see `expectationBook.ts`).
 */
import { equals } from "#core/equals.ts";
import type { ExpectationChange } from "#state/harmonicAnalysis/engine/changes.ts";
import type {
  Answer,
  Expectation,
  Ground,
  Subject,
} from "#state/harmonicAnalysis/engine/expectations/expectation.ts";
import type { ExpectationUpdate } from "#state/harmonicAnalysis/engine/expectations/expectationBook.ts";
import type { RaiserBySource } from "#state/harmonicAnalysis/engine/expectations/expectationSources.ts";
import { chromaticNoteRaisers } from "#state/harmonicAnalysis/engine/expectations/expectationsOfChromaticNotes.ts";
import { dominantRaisers } from "#state/harmonicAnalysis/engine/expectations/expectationsOfDominants.ts";
import { embellishingToneRaisers } from "#state/harmonicAnalysis/engine/expectations/expectationsOfEmbellishingTones.ts";
import { phraseAndKeyRaisers } from "#state/harmonicAnalysis/engine/expectations/expectationsOfPhrasesAndKeys.ts";
import { progressionRaisers } from "#state/harmonicAnalysis/engine/expectations/expectationsOfProgressions.ts";
import { noteTendencyRaisers } from "#state/harmonicAnalysis/engine/expectations/expectationsOfScaleDegrees.ts";
import { tendencyToneRaisers } from "#state/harmonicAnalysis/engine/expectations/expectationsOfTendencyTones.ts";
import type { Reason } from "#state/harmonicAnalysis/engine/hypothesis.ts";

export type Expectations = ReadonlyMap<string, Expectation>;

/** Every way the hypotheses raise expectations, in the order the analysis lists what they raise. */
export const RAISERS: readonly RaiserBySource[] = [
  ...tendencyToneRaisers,
  ...noteTendencyRaisers,
  ...chromaticNoteRaisers,
  ...dominantRaisers,
  ...progressionRaisers,
  ...phraseAndKeyRaisers,
  ...embellishingToneRaisers,
];

/** What the event did with the expectations: each answer it gave that meets one or goes against it, told of the hypothesis that raised it. */
export function expectationChanges(
  updates: readonly ExpectationUpdate[],
  eventIndex: number,
): readonly ExpectationChange[] {
  return updates.flatMap(({ before, after }) => {
    const known = before?.answers ?? [];
    return after.answers
      .filter(
        (answer) =>
          answer.at === eventIndex &&
          answer.outcome !== "Released" &&
          answer.outcome !== "Lapsed" &&
          !known.some((each) => equals(each, answer)),
      )
      .map((answer) => changeOf(after, answer));
  });
}

function changeOf(expectation: Expectation, answer: Answer): ExpectationChange {
  const isMet = answer.outcome === "Met";
  const reason: Reason = {
    condition: statementOf(expectation.ground),
    isMet,
    ...(expectation.ground.kind === "Tendency" ? { isFinding: true } : {}),
    noteIds: [expectation.about, answer.by].flatMap(noteIdsOf),
    ...(answer.by.kind === "Reading" ? { via: answer.by.hypothesisId } : {}),
  };
  return {
    hypothesisId: expectation.raisedBy,
    kind: isMet ? "Resolved" : "WentAnotherWay",
    reasons: [reason],
    expectationId: expectation.id,
  };
}

function statementOf(ground: Ground): string {
  return ground.kind === "Tendency" ? ground.rule.statement : ground.condition;
}

function noteIdsOf(subject: Subject): readonly number[] {
  return subject.kind === "Note" ? [subject.noteId] : [];
}
