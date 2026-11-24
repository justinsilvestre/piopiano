/**
 * The note an expectation of a note names on the screen. A reading with a key of its own lists the step of that key's scale first.
 * A reading without one, such as a passing tone or a chord's seventh, lists a step either way with the half step first,
 * so the screen puts first the step of the scale of the key the followed way of hearing has at the note; where it has none, it names no note.
 */
import type { Expectation } from "#state/harmonicAnalysis/engine/expectations/expectation.ts";
import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  type Heard,
  noteOf,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import {
  modulo,
  nameOf,
} from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import { returnLabelOf } from "#state/harmonicAnalysis/engine/output/expectedReturnShown.ts";
import type { ExpectedNote } from "#state/harmonicAnalysis/hearing.ts";
import { isInScale, type Key } from "#state/harmonicAnalysis/patterns/key.ts";

/** What the screen's expectations are worked out with: the music heard, the hypotheses, and the key the followed way of hearing has at each event. */
export type Showing = Readonly<{
  heard: Heard;
  hypotheses: ReadonlyMap<string, Hypothesis>;
  keyAt: (event: number) => Key | undefined;
}>;

/** The notes that would meet an expectation of a note, the most expected first, or undefined where no one note can be named first. */
export function expectedNoteOf(
  expectation: Expectation,
  showing: Showing,
): ExpectedNote | undefined {
  const { about } = expectation;
  if (about.kind !== "Note") return undefined;
  const options = expectation.projected.flatMap((each) =>
    each.kind === "Note" ? [{ midi: each.midi, spelling: each.spelling }] : [],
  );
  const raiser = showing.hypotheses.get(expectation.raisedBy);
  if (options.length === 1 || (raiser !== undefined && "key" in raiser))
    return { noteId: about.noteId, options };
  const key = showing.keyAt(expectation.from);
  if (options.length === 0 || key === undefined) return undefined;
  const isOfScale = (option: (typeof options)[number]) =>
    isInScale(key, modulo(option.midi, 12));
  return {
    noteId: about.noteId,
    options: [
      ...options.filter(isOfScale),
      ...options.filter((each) => !isOfScale(each)),
    ],
  };
}

/**
 * A note expected of a note is named by both notes, as "B to C", where one note can be named first, and a return across a change of mode as `returnLabelOf` words it;
 * anything else as its expectation names it.
 */
export function labelOf(expectation: Expectation, showing: Showing): string {
  const returnLabel = returnLabelOf(expectation, showing.hypotheses);
  if (returnLabel !== undefined) return returnLabel;
  const expectedNote = expectedNoteOf(expectation, showing);
  const note = expectedNote && noteOf(showing.heard, expectedNote.noteId);
  const first = expectedNote?.options[0];
  return note === undefined || first === undefined
    ? expectation.label
    : `${nameOf(note.spelling)} to ${nameOf(first.spelling)}`;
}
