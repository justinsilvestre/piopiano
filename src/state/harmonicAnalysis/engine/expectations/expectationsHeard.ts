/**
 * What a way of hearing leaves open and what the music has answered, read off the expectations the engine keeps.
 * An expectation belongs to a way of hearing that takes the reading that raises it, where it raises it, with everything it presumes.
 * A key raises its expectations from its start, and they belong to a way of hearing that takes the key anywhere in its span.
 * Its answer there is the one a note gave, or a reading that the way of hearing also takes.
 */
import {
  type Answer,
  answerUnder,
  type Expectation,
} from "#state/harmonicAnalysis/engine/expectations/expectation.ts";
import type { Expectations } from "#state/harmonicAnalysis/engine/expectations/expectations.ts";
import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  takes,
  takesAt,
  takesGroundsOf,
  type WayOfHearing,
} from "#state/harmonicAnalysis/engine/ranking/wayOfHearing.ts";
import { ofKinds } from "#state/harmonicAnalysis/engine/revision.ts";

/** An expectation as a way of hearing holds it, with the answer it has there, if any. */
export type HeardExpectation = Readonly<{
  expectation: Expectation;
  answer: Answer | undefined;
}>;

/**
 * The expectations the way of hearing holds, in the order they were raised.
 * It also holds, gone against, what a reading closed by going against its own definition expected,
 * where it takes what that reading rested on and no other reading of the same note.
 */
export function expectationsHeard(
  expectations: Expectations,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  way: WayOfHearing,
): readonly HeardExpectation[] {
  const isTakenAt = (id: string, event: number) =>
    takesAt(way, hypotheses, id, event);
  const readingsOfNote = embellishmentsByNote(hypotheses);
  // A key's span covers every place its key is offered, so a way of hearing may take it only after its start.
  const isRaisedUnder = ({ raisedBy, from }: Expectation) =>
    hypotheses.get(raisedBy)?.kind === "Key"
      ? takes(way, hypotheses, raisedBy)
      : isTakenAt(raisedBy, from);
  return [...expectations.values()]
    .filter(
      (each) =>
        each.droppedAt === undefined &&
        each.presumes.every((id) => takes(way, hypotheses, id)),
    )
    .map((expectation) => ({
      expectation,
      answer: answerUnder(expectation, isTakenAt),
    }))
    .filter(
      (held) =>
        isRaisedUnder(held.expectation) ||
        isHeardGoingAgainst(held, hypotheses, way, readingsOfNote),
    )
    .sort((first, second) => first.expectation.from - second.expectation.from);
}

/** Whether the expectation is raised by the event and not answered until after it. */
export function isLeftOpenAt(held: HeardExpectation, event: number): boolean {
  return (
    held.expectation.from <= event &&
    (held.answer === undefined || held.answer.at > event)
  );
}

/** Whether the event answers the expectation. */
export function isAnsweredAt(held: HeardExpectation, event: number): boolean {
  return held.answer?.at === event;
}

/** Whether the way of hearing heard the reading that raised the expectation closed by going against the definition it rests on. */
function isHeardGoingAgainst(
  { expectation, answer }: HeardExpectation,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  way: WayOfHearing,
  readingsOfNote: (noteId: number) => readonly Hypothesis[],
): boolean {
  const reading = hypotheses.get(expectation.raisedBy);
  return (
    expectation.ground.kind === "Definition" &&
    answer?.outcome === "GoneAgainst" &&
    reading?.status === "Closed" &&
    takesGroundsOf(way, hypotheses, reading) &&
    !takesAnotherReadingOfItsNote(way, hypotheses, reading, readingsOfNote)
  );
}

function takesAnotherReadingOfItsNote(
  way: WayOfHearing,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  reading: Hypothesis,
  readingsOfNote: (noteId: number) => readonly Hypothesis[],
): boolean {
  if (reading.kind !== "Embellishment") return false;
  return readingsOfNote(reading.noteId).some(
    (each) => each.id !== reading.id && takes(way, hypotheses, each.id),
  );
}

/** Finds the embellishments of a note among the hypotheses, which are looked through once, when first asked. */
function embellishmentsByNote(
  hypotheses: ReadonlyMap<string, Hypothesis>,
): (noteId: number) => readonly Hypothesis[] {
  let byNote: Map<number, Hypothesis[]> | undefined;
  return (noteId) => {
    if (byNote === undefined) {
      byNote = new Map();
      for (const each of ofKinds(hypotheses, ["Embellishment"]))
        if (each.kind === "Embellishment")
          byNote.set(each.noteId, [...(byNote.get(each.noteId) ?? []), each]);
    }
    return byNote.get(noteId) ?? [];
  };
}
