/** What the music did with an expectation, as a sentence for someone learning to hear it. */
import type {
  Answer,
  Expectation,
} from "#state/harmonicAnalysis/engine/expectations/expectation.ts";
import {
  type Heard,
  noteOf,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import { nameOf } from "#state/harmonicAnalysis/engine/observations/pitch.ts";

type Answered = Readonly<{
  expectation: Expectation;
  answer: Answer;
  /** What was expected, in a few words, such as "B to C" or "a cadence". */
  label: string;
}>;

/**
 * The answer as a sentence. Where a note answered a note, it names both and how the line moved, as "The F fell to E.";
 * otherwise it says whether what was expected came.
 */
export function answerSentence(heard: Heard, answered: Answered): string {
  const { expectation, answer, label } = answered;
  const from =
    expectation.about.kind === "Note"
      ? noteOf(heard, expectation.about.noteId)
      : undefined;
  const to =
    answer.by.kind === "Note" ? noteOf(heard, answer.by.noteId) : undefined;
  if (answer.outcome === "Lapsed")
    return `Nothing in ${from === undefined ? "its voice" : `the ${nameOf(from.spelling)}'s voice`} answered it before the next chord was over.`;
  if (from !== undefined && to !== undefined)
    return noteAnswer(answer, from, to);
  return readingAnswer(answer, label);
}

function noteAnswer(
  answer: Answer,
  from: ObservedNote,
  to: ObservedNote,
): string {
  const motion = `The ${nameOf(from.spelling)} ${verbOf(from, to)} ${nameOf(to.spelling)}`;
  switch (answer.outcome) {
    case "Met":
      return `${motion}.`;
    case "GoneAgainst":
      return `${motion} instead.`;
    case "Released":
      return `${motion}, which is one of the exceptions the rule allows.`;
    case "Lapsed":
      return `${motion} only after the next chord was over.`;
  }
}

function verbOf(from: ObservedNote, to: ObservedNote): string {
  if (to.midi > from.midi) return "rose to";
  return to.midi < from.midi ? "fell to" : "stayed on";
}

function readingAnswer(answer: Answer, label: string): string {
  switch (answer.outcome) {
    case "Met":
      return `As expected: ${label}.`;
    case "GoneAgainst":
      return `Not as expected: the music went another way.`;
    case "Released":
      return "The music went another way, which is one of the exceptions the rule allows.";
    case "Lapsed":
      return "Nothing answered it before the next chord was over.";
  }
}
