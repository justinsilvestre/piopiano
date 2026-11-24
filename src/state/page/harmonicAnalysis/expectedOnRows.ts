/**
 * Expectations of chords, cadences, phrases, progressions, and keys, drawn on the row of what they expect.
 * One still open is a short dashed bar just past the cursor; one answered is a small mark where the answer came.
 */
import type { Analysis, Layer } from "#state/harmonicAnalysis/analysis.ts";
import { beliefIn, heardUntil } from "#state/harmonicAnalysis/belief.ts";
import type { ExpectationShown } from "#state/harmonicAnalysis/hearing.ts";
import {
  expectationsAt,
  rootFollowed,
} from "#state/page/harmonicAnalysis/hearing.ts";

export type RowExpectations = Readonly<{
  /** The strongest expectations still open, at most two, each over the stretch past the cursor it is drawn on, in whole notes. */
  open: readonly OpenBar[];
  /** The weaker expectations also open on the row, which are not drawn for lack of room. */
  undrawn: readonly ExpectationShown[];
  /** The expectations answered so far, each at the time of the note that answered it. */
  marks: readonly AnswerMark[];
}>;

export type OpenBar = Readonly<{
  expectation: ExpectationShown;
  start: number;
  end: number;
}>;

export type AnswerMark = Readonly<{
  expectation: ExpectationShown;
  at: number;
  /** How many marks answered at the same note come before this one, so that marks on one note sit side by side. */
  besideOthers: number;
}>;

const MOST_OPEN_DRAWN = 2;

/** The order of strength, from the strongest: a condition of a definition, and then rules by their wording. */
const STRENGTH_ORDER = [undefined, "AlmostAlways", "Usually", "Often"];

/** The expectations each row draws after the event, as the way of hearing followed hears them. */
export function expectationsOnRows(
  analysis: Analysis,
  eventIndex: number,
  chosenId: string | undefined,
): ReadonlyMap<Layer, RowExpectations> {
  const rootId = rootFollowed(analysis, eventIndex, chosenId);
  const byRow = new Map<Layer, ExpectationShown[]>();
  for (const each of expectationsAt(analysis, eventIndex, rootId))
    if (each.shownIn !== "NoteMotion")
      byRow.set(each.shownIn, [...(byRow.get(each.shownIn) ?? []), each]);
  return new Map(
    [...byRow].map(([row, all]) => [row, rowOf(analysis, eventIndex, all)]),
  );
}

function rowOf(
  analysis: Analysis,
  eventIndex: number,
  all: readonly ExpectationShown[],
): RowExpectations {
  const isHeldAtCursor = heldAtCursorFinder(analysis, eventIndex);
  const open = strongestFirst(
    all.filter(
      (each) =>
        each.outcome === "Open" &&
        each.reasons.some((reason) => isHeldAtCursor(reason.readingId)),
    ),
  );
  const { start, end } = pastCursor(analysis, eventIndex);
  return {
    open: open
      .slice(0, MOST_OPEN_DRAWN)
      .map((expectation) => ({ expectation, start, end })),
    undrawn: open.slice(MOST_OPEN_DRAWN),
    marks: marksOf(analysis, all),
  };
}

function marksOf(
  analysis: Analysis,
  all: readonly ExpectationShown[],
): readonly AnswerMark[] {
  const countAt = new Map<number, number>();
  return all.flatMap((expectation) => {
    if (expectation.answeredAt === undefined) return [];
    const besideOthers = countAt.get(expectation.answeredAt) ?? 0;
    countAt.set(expectation.answeredAt, besideOthers + 1);
    const at = analysis.events[expectation.answeredAt]?.onset ?? 0;
    return [{ expectation, at, besideOthers }];
  });
}

/** The open expectations from the strongest down, the earliest raised first among equals. */
function strongestFirst(
  open: readonly ExpectationShown[],
): readonly ExpectationShown[] {
  const rankOf = (each: ExpectationShown) =>
    STRENGTH_ORDER.indexOf(each.reasons[0]?.strength);
  return [...open].sort(
    (first, second) =>
      rankOf(first) - rankOf(second) || first.from - second.from,
  );
}

/**
 * Finds whether a reading still holds where the cursor is: one the analysis does not know as a reading of its own counts as held,
 * and one that ended before the music heard so far does not, as a key the music has left, whose expectation of a cadence in that key no longer fits the moment.
 */
function heldAtCursorFinder(
  analysis: Analysis,
  eventIndex: number,
): (readingId: string) => boolean {
  const until = heardUntil(analysis, eventIndex);
  return (readingId) => {
    const belief = beliefIn(analysis, readingId, eventIndex);
    if (belief === undefined) return true;
    const { end } = belief.span;
    return (
      belief.standing === "Live" &&
      (end === undefined || end >= until - TOLERANCE)
    );
  };
}

const TOLERANCE = 1 / 1024;

/** The beat just past the cursor; at the last note, which has nothing after it, the stretch of that note. */
function pastCursor(
  analysis: Analysis,
  eventIndex: number,
): Readonly<{ start: number; end: number }> {
  const until = heardUntil(analysis, eventIndex);
  const start =
    until < analysis.length
      ? until
      : (analysis.events[eventIndex]?.onset ?? until);
  return { start, end: Math.min(analysis.length, start + analysis.beatLength) };
}
