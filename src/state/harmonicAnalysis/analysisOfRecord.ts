/** An analysis read from a record as it stands, which keeps reading only those events even as the record grows (see `analysisRecord.ts`). */
import type {
  Analysis,
  AnalysisNote,
} from "#state/harmonicAnalysis/analysis.ts";
import type { AnalysisRecord } from "#state/harmonicAnalysis/analysisRecord.ts";
import { beatLengthOf } from "#state/harmonicAnalysis/observations/metricWeight.ts";
import type { Observations } from "#state/harmonicAnalysis/observations/observations.ts";

/** What the analysis takes from the passage itself rather than from its notes, and the notes' measures and numbering where the passage gives them. */
type PassageShown = Pick<
  Analysis,
  "title" | "composer" | "excerpt" | "musicXml"
> &
  Partial<
    Pick<Analysis, "firstMeasureNumber" | "measures" | "scoreSteps" | "experts">
  >;

type FromNotes = Pick<
  Analysis,
  | "firstMeasureNumber"
  | "measureLength"
  | "beatLength"
  | "length"
  | "keySignatureFifths"
  | "notes"
>;

export function analysisOfRecord(
  passage: PassageShown,
  record: AnalysisRecord,
): Analysis {
  return {
    ...fromNotesOf(record),
    ...passage,
    events: [...record.events],
    record,
  };
}

const fromNotesByRecord = new WeakMap<AnalysisRecord, FromNotes>();

function fromNotesOf(record: AnalysisRecord): FromNotes {
  const known = fromNotesByRecord.get(record);
  if (known !== undefined) return known;
  const { observations } = record;
  const first = observations.events[0];
  const found = {
    firstMeasureNumber: first?.measureNumber ?? 1,
    measureLength: first?.measureLength ?? 1,
    beatLength: beatLengthOf(first?.timeSignature ?? { beats: 4, beatType: 4 }),
    length: observations.notes.reduce(
      (end, note) => Math.max(end, note.end),
      0,
    ),
    keySignatureFifths: first?.keySignature.fifths ?? 0,
    notes: notesOf(observations),
  };
  fromNotesByRecord.set(record, found);
  return found;
}

/** The notes as `engine/toAnalysis.ts` gives them, each with the first note of its line. */
function notesOf(observations: Observations): readonly AnalysisNote[] {
  const lines = new Map<number, number>();
  const lineOf = (id: number): number => {
    const known = lines.get(id);
    if (known !== undefined) return known;
    const before = observations.previousInLine.get(id);
    const line = before === undefined ? id : lineOf(before);
    lines.set(id, line);
    return line;
  };
  return observations.notes.map((note) => ({
    id: note.id,
    midi: note.midi,
    spelling: note.spelling,
    onset: note.onset,
    end: note.end,
    eventIndex: note.eventIndex,
    lineId: lineOf(note.id),
  }));
}
