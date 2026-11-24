/** The accidental an expected note needs on the staff, given the key signature and the notes before it in its measure. */
import type {
  Analysis,
  AnalysisNote,
} from "#state/harmonicAnalysis/analysis.ts";
import { writtenAccidental } from "#state/score/writtenAccidental.ts";

/** The accidental a note needs in front of it at the given time, or undefined where none is needed. */
export function accidentalAt(
  analysis: Analysis,
  time: number,
  note: Pick<AnalysisNote, "midi" | "spelling">,
): string | undefined {
  return writtenAccidental(
    note,
    analysis.keySignatureFifths ?? 0,
    earlierInMeasure(analysis, time),
  );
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
