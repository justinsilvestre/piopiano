/** What the way of hearing the passage that is followed leads a listener to expect just past the cursor, for the score and the chords row to show. */
import type {
  Analysis,
  AnalysisNote,
  Projection,
} from "#state/harmonicAnalysis/analysis.ts";
import { heardUntil } from "#state/harmonicAnalysis/belief.ts";
import { analysisOf, type Model } from "#state/page/harmonicAnalysis.ts";
import { interpretationFollowed } from "#state/page/harmonicAnalysisInterpretations.ts";
import { writtenAccidental } from "#state/score/writtenAccidental.ts";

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

/** A chord expected past the cursor, as its symbol and the stretch it is drawn over, in whole notes from the start of the passage. */
export type ExpectedChord = Readonly<{
  label: string;
  start: number;
  end: number;
}>;

export type Expected = Readonly<{
  ghosts: readonly Ghost[];
  chords: readonly ExpectedChord[];
}>;

const NOTHING: Expected = { ghosts: [], chords: [] };

/** What is expected just past the cursor, as the highlighted way of hearing the passage hears it, or the most likely one when every reading is shown. */
export function expectedShown(model: Model): Expected {
  const analysis = analysisOf(model);
  const interpretation = interpretationFollowed(
    analysis,
    model.eventIndex,
    model.heardAs,
  );
  return interpretation === undefined
    ? NOTHING
    : expectedAt(analysis, model.eventIndex, interpretation.memberIds);
}

/** What the hypotheses with the given ids lead a listener to expect at the event and have not yet had answered. Nothing is expected past the last event. */
export function expectedAt(
  analysis: Analysis,
  eventIndex: number,
  memberIds: ReadonlySet<string>,
): Expected {
  if (eventIndex >= analysis.events.length - 1) return NOTHING;
  const pending = analysis.hypotheses
    .filter((hypothesis) => memberIds.has(hypothesis.id))
    .flatMap((hypothesis) => hypothesis.projections ?? [])
    .filter((projection) => isPendingAt(projection, eventIndex));
  const start = heardUntil(analysis, eventIndex);
  const notes = new Map((analysis.notes ?? []).map((note) => [note.id, note]));
  const ghosts = new Map<number, Ghost>();
  const chords = new Map<string, ExpectedChord>();
  for (const projection of pending)
    if (projection.kind === "Chord")
      chords.set(projection.label, {
        label: projection.label,
        start,
        end: start + analysis.beatLength,
      });
    else {
      const note = notes.get(projection.noteId);
      if (note !== undefined)
        ghosts.set(note.id, {
          index: note.eventIndex,
          midi: note.midi,
          letterSteps: projection.letterSteps,
          accidental: writtenAccidental(
            projection,
            analysis.keySignatureFifths ?? 0,
            earlierInMeasure(analysis, start),
          ),
          atIndex: eventIndex + 1,
        });
    }
  return { ghosts: [...ghosts.values()], chords: [...chords.values()] };
}

/** The notes of the measure the time falls in that begin before it. */
function earlierInMeasure(
  analysis: Analysis,
  time: number,
): readonly AnalysisNote[] {
  const measureStart =
    Math.floor(time / analysis.measureLength) * analysis.measureLength;
  return (analysis.notes ?? []).filter(
    (note) => note.onset >= measureStart && note.onset < time,
  );
}

function isPendingAt(projection: Projection, eventIndex: number): boolean {
  return (
    projection.from <= eventIndex &&
    (projection.until === undefined || eventIndex < projection.until)
  );
}
