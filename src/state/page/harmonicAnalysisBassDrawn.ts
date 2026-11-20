/**
 * The bass the Voices row draws: the readings of the bass on the best path of the bass, each where the path takes it,
 * except where the path takes a note the analysis hears in a voice above the bass. Such a note only fills in the chord over its real bass
 * (Kostka, Payne & Almén, p. 115), which gives the Roman numeral its inversion, so the bass before it is drawn on beneath it.
 */
import {
  type Analysis,
  hypothesisOf,
  rankingsAt,
  type Segment,
} from "#state/harmonicAnalysis/analysis.ts";
import { beliefsAt } from "#state/harmonicAnalysis/belief.ts";
import { voiceOf } from "#state/page/harmonicAnalysisVoices.ts";

/** A reading of the bass drawn over the events from `from` up to `to`, with the note heard as the bass there. */
export type DrawnBass = Readonly<{
  id: string;
  noteId: number | undefined;
  from: number;
  to: number;
}>;

/** The stretches over which the Voices row draws each reading of the bass after the event, in order. */
export function bassesDrawnAt(
  analysis: Analysis,
  eventIndex: number,
): readonly DrawnBass[] {
  const isAbove = isAboveTheBassFinder(analysis, eventIndex);
  const drawn: DrawnBass[] = [];
  for (const piece of (
    rankingsAt(analysis, eventIndex)?.Voice?.best ?? []
  ).flatMap((segment) => piecesOf(analysis, segment))) {
    const last = drawn.at(-1);
    const isGoingOn =
      last?.to === piece.from &&
      (isAbove(piece.noteId) ||
        (last.id === piece.id && last.noteId === piece.noteId));
    if (last !== undefined && isGoingOn)
      drawn[drawn.length - 1] = { ...last, to: piece.to };
    else drawn.push(piece);
  }
  return drawn;
}

/** Finds whether a note lies in a voice above the bass, as the readings of the voices live after the event hear it. */
export function isAboveTheBassFinder(
  analysis: Analysis,
  eventIndex: number,
): (noteId: number | undefined) => boolean {
  const above = new Set(
    beliefsAt(analysis, eventIndex).flatMap(({ hypothesis, standing }) => {
      const voice = voiceOf(hypothesis);
      return standing === "Live" && voice !== undefined && voice !== "Bass"
        ? (hypothesis.noteIds ?? [])
        : [];
    }),
  );
  return (noteId) => noteId !== undefined && above.has(noteId);
}

/** The segment of the path, divided where a reading of the bass held over several notes strikes the next, each piece with its note. */
function piecesOf(analysis: Analysis, segment: Segment): readonly DrawnBass[] {
  const starts = (hypothesisOf(analysis, segment.id)?.noteIds ?? []).flatMap(
    (noteId) => {
      const note = analysis.notes?.[noteId];
      return note === undefined || note.eventIndex >= segment.to
        ? []
        : [{ noteId, from: Math.max(segment.from, note.eventIndex) }];
    },
  );
  const pieces = starts.filter(
    (start, index) => starts[index + 1]?.from !== start.from,
  );
  if (pieces.length === 0) return [{ ...segment, noteId: undefined }];
  return pieces.map((piece, index) => ({
    id: segment.id,
    noteId: piece.noteId,
    from: piece.from,
    to: pieces[index + 1]?.from ?? segment.to,
  }));
}
