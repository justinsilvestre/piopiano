/**
 * The expectations the hypotheses raise, kept up to date as each event is heard, and what each event did with them.
 * Every expectation ever raised is kept, with its answers, so that a way of hearing can be asked what it left open and what was answered.
 * An expectation whose reading is set aside while it is open is dropped, and comes back if the reading does.
 */
import { equals } from "#core/equals.ts";
import type { Reaches } from "#state/harmonicAnalysis/engine/answerReach.ts";
import type { ExpectationChange } from "#state/harmonicAnalysis/engine/changes.ts";
import {
  type Answer,
  type Expectation,
  type Ground,
  isOpen,
  type Subject,
} from "#state/harmonicAnalysis/engine/expectation.ts";
import type {
  Hypotheses,
  Raiser,
} from "#state/harmonicAnalysis/engine/expectationRaising.ts";
import { chromaticNoteExpectations } from "#state/harmonicAnalysis/engine/expectationsOfChromaticNotes.ts";
import { dominantExpectations } from "#state/harmonicAnalysis/engine/expectationsOfDominants.ts";
import { embellishingToneExpectations } from "#state/harmonicAnalysis/engine/expectationsOfEmbellishingTones.ts";
import { phraseAndKeyExpectations } from "#state/harmonicAnalysis/engine/expectationsOfPhrasesAndKeys.ts";
import { progressionExpectations } from "#state/harmonicAnalysis/engine/expectationsOfProgressions.ts";
import { noteTendencyExpectations } from "#state/harmonicAnalysis/engine/expectationsOfScaleDegrees.ts";
import { tendencyToneExpectations } from "#state/harmonicAnalysis/engine/expectationsOfTendencyTones.ts";
import type { Reason } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import type { Heard } from "#state/harmonicAnalysis/observations/heard.ts";

export type Expectations = ReadonlyMap<string, Expectation>;

const RAISERS: readonly Raiser[] = [
  tendencyToneExpectations,
  noteTendencyExpectations,
  chromaticNoteExpectations,
  dominantExpectations,
  progressionExpectations,
  phraseAndKeyExpectations,
  embellishingToneExpectations,
];

/** The expectations after the latest event heard, from those after the event before it, given the harmonies of the best path of chords. */
export function expectationsAfter(
  heard: Heard,
  hypotheses: Hypotheses,
  before: Expectations,
  reaches: Reaches,
): Expectations {
  const raised = new Map(
    RAISERS.flatMap((raise) => raise(heard, hypotheses, reaches)).map(
      (each) => [each.id, each] as const,
    ),
  );
  const after = new Map<string, Expectation>();
  for (const [id, earlier] of before) {
    const now = raised.get(id);
    if (now !== undefined) after.set(id, earlierIfSame(now, earlier));
    else
      after.set(
        id,
        isOpen(earlier) ? { ...earlier, droppedAt: heard.eventIndex } : earlier,
      );
  }
  for (const [id, each] of raised) if (!after.has(id)) after.set(id, each);
  return after;
}

/** Each expectation raised that was found the same as one kept before, with that one, so that one raised again need not be compared again. */
const foundSame = new WeakMap<Expectation, Expectation>();

/** The earlier expectation where the one raised now says the same, so that what did not change stays the same object. */
function earlierIfSame(now: Expectation, earlier: Expectation): Expectation {
  if (foundSame.get(now) === earlier) return earlier;
  if (!equals(now, earlier)) return now;
  foundSame.set(now, earlier);
  return earlier;
}

/** What the event did with the expectations: each answer it gave that meets one or goes against it, told of the hypothesis that raised it. */
export function expectationChanges(
  before: Expectations,
  after: Expectations,
  eventIndex: number,
): readonly ExpectationChange[] {
  return [...after.values()].flatMap((expectation) => {
    const known = before.get(expectation.id)?.answers ?? [];
    return expectation.answers
      .filter(
        (answer) =>
          answer.at === eventIndex &&
          answer.outcome !== "Released" &&
          answer.outcome !== "Lapsed" &&
          !known.some((each) => equals(each, answer)),
      )
      .map((answer) => changeOf(expectation, answer));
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
