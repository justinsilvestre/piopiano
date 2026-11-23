/**
 * The row of note-to-note expectations under the score: a bar for each note the way of hearing the passage that is followed expects to move on,
 * from the note that raises the expectation to the note that answers it, and the faint note heads past the cursor for notes still expected.
 * Expectations of chords, phrases, and keys are drawn on their own rows (see `harmonicAnalysisExpectedOnRows.ts`).
 */

import type {
  Analysis,
  AnalysisNote,
} from "#state/harmonicAnalysis/analysis.ts";
import { noteEventCountOf } from "#state/harmonicAnalysis/analysisEnd.ts";
import { heardUntil } from "#state/harmonicAnalysis/belief.ts";
import type {
  ExpectationShown,
  ExpectedNote,
} from "#state/harmonicAnalysis/hearing.ts";
import { accidentalAt } from "#state/page/harmonicAnalysisAccidental.ts";
import {
  expectationsAt,
  rootFollowed,
} from "#state/page/harmonicAnalysisHearing.ts";
import { onsetsOf } from "#state/page/harmonicAnalysisOnsets.ts";
import { rowsOf } from "#state/page/harmonicAnalysisRows.ts";
import type { Stretch } from "#state/page/harmonicAnalysisStretch.ts";

export type ExpectedRow = Readonly<{
  bars: readonly ExpectedBar[];
  /** How many rows the row keeps: the same at every note, unless the bars shown need more. */
  rowCount: number;
  ghosts: readonly Ghost[];
}>;

/**
 * A bar of the row, over the stretch of the passage in whole notes. A bar answered ends where the note that answered it begins.
 * A bar still open runs a beat past what has been heard, which it reaches at `heardEnd`.
 */
export type ExpectedBar = Readonly<{
  expectation: ExpectationShown;
  start: number;
  end: number;
  heardEnd: number;
  /** The time up to which the bar's row holds no other bar, so that its label may run on past a bar one note long. */
  roomEnd: number;
  /** Rows are counted from the top. */
  row: number;
}>;

/**
 * A note head to draw faintly past the cursor: the note that raises the expectation, by the event it begins at and its key,
 * how many letter names above or below it the expected note is written, the accidental it needs, if any, and the event to draw it at.
 */
export type Ghost = Readonly<{
  index: number;
  midi: number;
  letterSteps: number;
  accidental: string | undefined;
  atIndex: number;
}>;

/**
 * The row after the event, as the way of hearing followed hears it: the most likely, or the likeliest that takes the chosen reading.
 * Where a stretch is given, only the bars that reach into it are placed.
 */
export function expectedRow(
  analysis: Analysis,
  eventIndex: number,
  chosenId: string | undefined,
  rowsKept: number,
  stretch?: Stretch,
): ExpectedRow {
  const rootId = rootFollowed(analysis, eventIndex, chosenId);
  const bars = barsOf(analysis, eventIndex, rootId, stretch);
  return {
    bars,
    rowCount: Math.max(rowsKept, ...bars.map((bar) => bar.row + 1)),
    ghosts: ghostsOf(analysis, eventIndex, bars),
  };
}

function barsOf(
  analysis: Analysis,
  eventIndex: number,
  rootId: string | undefined,
  stretch: Stretch | undefined,
): readonly ExpectedBar[] {
  const until = heardUntil(analysis, eventIndex);
  const pastCursor = Math.min(analysis.length, until + analysis.beatLength);
  const onsetOf = (event: number) => analysis.events[event]?.onset ?? until;
  const spans = expectationsAt(analysis, eventIndex, rootId)
    .filter((expectation) => expectation.shownIn === "NoteMotion")
    .map((expectation) => ({
      expectation,
      start: onsetOf(expectation.from),
      end:
        expectation.answeredAt === undefined
          ? pastCursor
          : onsetOf(expectation.answeredAt),
      heardEnd:
        expectation.answeredAt === undefined
          ? until
          : onsetOf(expectation.answeredAt),
    }));
  const withRoom = spans
    .map((span) => ({
      ...span,
      roomEnd: Math.max(span.end, span.start + analysis.beatLength),
    }))
    .filter(
      (span) =>
        stretch === undefined ||
        (span.roomEnd > stretch.start && span.start < stretch.end),
    );
  const rows = rowsOf(
    onsetsOf(analysis),
    withRoom.map((span) => ({ start: span.start, end: span.roomEnd })),
  );
  return withRoom.map((span, index) => ({ ...span, row: rows[index] ?? 0 }));
}

/** How many rows the most likely way of hearing needs at the note, over the stretch where one is given. */
export function usualRowsNeededAt(
  analysis: Analysis,
  eventIndex: number,
  stretch?: Stretch,
): number {
  return Math.max(
    1,
    ...barsOf(analysis, eventIndex, undefined, stretch).map(
      (bar) => bar.row + 1,
    ),
  );
}

/** The notes still expected at the event, each drawn at the next event. Nothing is expected past the last event. */
function ghostsOf(
  analysis: Analysis,
  eventIndex: number,
  bars: readonly ExpectedBar[],
): readonly Ghost[] {
  if (eventIndex >= noteEventCountOf(analysis) - 1) return [];
  const notes = new Map((analysis.notes ?? []).map((note) => [note.id, note]));
  const ghosts = new Map<string, Ghost>();
  for (const { expectation } of bars) {
    const expected = expectation.expectedNote;
    const note = expected && notes.get(expected.noteId);
    if (expectation.outcome !== "Open" || note === undefined) continue;
    const time = heardUntil(analysis, eventIndex);
    const ghost = ghostOf(analysis, time, note, expected as ExpectedNote);
    ghosts.set(JSON.stringify([note.id, ghost.midi]), {
      ...ghost,
      atIndex: eventIndex + 1,
    });
  }
  return [...ghosts.values()];
}

/** The note head for the first of the notes expected, which is the one the staff writes most plainly (see `asWritten`). */
function ghostOf(
  analysis: Analysis,
  time: number,
  note: AnalysisNote,
  expected: ExpectedNote,
): Omit<Ghost, "atIndex"> {
  const option = expected.options[0] ?? note;
  return {
    index: note.eventIndex,
    midi: note.midi,
    letterSteps: letterStepsBetween(note, option),
    accidental: accidentalAt(analysis, time, option),
  };
}

const LETTERS = "CDEFGAB";

/** How many letter names the second note is written above the first, or below it where negative, for a step or a repeated note. */
function letterStepsBetween(
  from: Pick<AnalysisNote, "midi" | "spelling">,
  to: Pick<AnalysisNote, "midi" | "spelling">,
): number {
  const up =
    (LETTERS.indexOf(to.spelling.letter) -
      LETTERS.indexOf(from.spelling.letter) +
      7) %
    7;
  return to.midi < from.midi && up !== 0 ? up - 7 : up;
}
