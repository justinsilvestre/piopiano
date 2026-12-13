import {
  MusicPartManagerIterator,
  type MusicSheet,
  type Note,
  type OpenSheetMusicDisplay,
  type SourceMeasure,
  type VoiceEntry,
} from "opensheetmusicdisplay";
import type { Hand } from "#state/score/hand.ts";
import type { KeySignature } from "#state/score/keySignature.ts";
import type {
  Clefs,
  Step,
  Note as StepNote,
  Rest as StepRest,
  Tremolo,
} from "#state/score/step.ts";
import { countedBeatLength } from "#web/countedBeatLength.ts";
import { pianoStaffIds } from "#web/piano-staves.ts";
import { clefsAt, clefTimeline } from "#web/score-clefs.ts";
import { dynamicMarks } from "#web/score-dynamic-marks.ts";
import { keySignatureOf } from "#web/score-measures.ts";
import {
  articulationsOf,
  graceEntriesOf,
  noteValueOf,
  type OctaveSign,
  octaveShiftAt,
  octaveSignsOf,
  ornamentOf,
  spellingOf,
} from "#web/score-notation.ts";
import { tempoChangeMarks } from "#web/score-tempo-marks.ts";

/** OSMD counts octaves from a different origin than MIDI does. */
const MIDI_OFFSET = 12;
const DEFAULT_BPM = 120;
/** How far apart two lengths in whole notes may be and still count as equal. */
const LENGTH_TOLERANCE = 1e-6;

/** The piano's staves: their ids in the sheet and their positions among all the sheet's staves. */
type PianoStaves = {
  ids: Set<number>;
  rightId: number | undefined;
  upperIndex: number;
  lowerIndex: number;
};

/**
 * Walks the sheet in performance order and records, for each cursor position, the notes and rests that begin there.
 * Only the piano's notes are kept (see `pianoStaffIds`); its first staff is the right hand and the others the left.
 */
export function extractSteps(osmd: OpenSheetMusicDisplay): Step[] {
  const sheet = osmd.Sheet;
  const staves = pianoStavesOf(sheet);
  const measureIndexes = new Map(
    sheet.SourceMeasures.map((measure, position) => [measure, position]),
  );
  const octaveSigns = octaveSignsOf(sheet);
  const clefs = clefTimeline(sheet, (index) => roleOf(index, sheet, staves));
  const tempoMarks = tempoChangeMarks(sheet);
  const dynamics = dynamicMarks(sheet);
  const iterator = new MusicPartManagerIterator(sheet);
  const steps: Step[] = [];
  let keySignature: KeySignature = { fifths: 0, mode: undefined };
  let previousMeasure: SourceMeasure | null = null;
  let previousTimestamp = 0;
  let performedMeasureStart = 0;
  while (!iterator.EndReached) {
    const measure = iterator.CurrentMeasure;
    const entries = iterator.CurrentVoiceEntries;
    const keyInstruction = measure.getKeyInstruction(staves.upperIndex);
    if (keyInstruction) keySignature = keySignatureOf(keyInstruction);
    const timestamp = iterator.currentTimeStamp.RealValue;
    const measureStart = measure.AbsoluteTimestamp.RealValue;
    const isNewPass =
      measure !== previousMeasure ||
      timestamp < previousTimestamp - LENGTH_TOLERANCE;
    if (previousMeasure !== null && isNewPass)
      performedMeasureStart += previousMeasure.Duration.RealValue;
    const markedAfter =
      measure === previousMeasure
        ? previousTimestamp + LENGTH_TOLERANCE
        : measureStart - LENGTH_TOLERANCE;
    const notes = entries.flatMap((entry) =>
      notesOf(entry, staves, octaveSigns, timestamp),
    );
    const signature = measure.ActiveTimeSignature;
    steps.push({
      index: steps.length,
      measureIndex: measureIndexes.get(measure) ?? -1,
      measureNumber: measure.MeasureNumber,
      timestamp,
      measureStart,
      performedAt: performedMeasureStart + timestamp - measureStart,
      beatLength: countedBeatLength(
        signature?.Numerator || 4,
        signature?.Denominator || 4,
      ),
      bpm:
        iterator.CurrentBpm > 0
          ? iterator.CurrentBpm
          : sheet.DefaultStartTempoInBpm || DEFAULT_BPM,
      marksTempoChange: isMarkedAt(tempoMarks, markedAfter, timestamp),
      marksDynamic: isMarkedAt(dynamics, markedAfter, timestamp),
      keySignature,
      timeSignature: {
        beats: signature?.Numerator || 4,
        beatType: signature?.Denominator || 4,
      },
      clefs: clefsAt(clefs, timestamp),
      notes,
      rests: restsOf(entries, staves, notes),
    });
    previousMeasure = measure;
    previousTimestamp = timestamp;
    iterator.moveToNext();
  }
  return steps;
}

/** Whether any of the marks falls after the given position and no later than the step's timestamp. */
function isMarkedAt(
  marks: number[],
  after: number,
  timestamp: number,
): boolean {
  return marks.some(
    (mark) => mark > after && mark <= timestamp + LENGTH_TOLERANCE,
  );
}

/** The position among all the sheet's staves of the first instrument's first staff, which is the right hand's. */
export function firstStaffIndexOf(sheet: MusicSheet): number {
  const firstStaff = sheet.Instruments[0]?.Staves[0];
  return firstStaff ? sheet.Staves.indexOf(firstStaff) : -1;
}

export function midiOf(note: Note): number | null {
  if (note.isRest() || !note.Pitch) return null;
  return note.halfTone + MIDI_OFFSET;
}

/** The position among all the sheet's staves of the piano's upper or lower staff, or -1 when it has none. */
export function pianoStaffIndexOf(
  sheet: MusicSheet,
  staff: keyof Clefs,
): number {
  const staves = pianoStavesOf(sheet);
  return staff === "upper" ? staves.upperIndex : staves.lowerIndex;
}

function pianoStavesOf(sheet: MusicSheet): PianoStaves {
  const ids = pianoStaffIds(
    sheet.Instruments.map((instrument) => ({
      name: instrument.Name,
      staffIds: instrument.Staves.map((staff) => staff.idInMusicSheet),
    })),
  );
  const indexOf = (id: number | undefined) =>
    sheet.Staves.findIndex((staff) => staff.idInMusicSheet === id);
  return {
    ids: new Set(ids),
    rightId: ids[0],
    upperIndex: firstStaffIndexOf(sheet),
    lowerIndex: indexOf(ids[1]),
  };
}

/** Which of the piano's staves a staff of the sheet is, given its position among all the sheet's staves. */
function roleOf(
  staffIndex: number,
  sheet: MusicSheet,
  staves: PianoStaves,
): keyof Clefs | null {
  const id = sheet.Staves[staffIndex]?.idInMusicSheet;
  if (id === undefined || !staves.ids.has(id)) return null;
  return id === staves.rightId ? "upper" : "lower";
}

function handOf(entry: VoiceEntry, staves: PianoStaves): Hand | undefined {
  if (entry.IsGrace) return undefined;
  const staffId = entry.ParentSourceStaffEntry?.ParentStaff?.idInMusicSheet;
  if (staffId === undefined || !staves.ids.has(staffId)) return undefined;
  return staffId === staves.rightId ? "RightHand" : "LeftHand";
}

function notesOf(
  entry: VoiceEntry,
  staves: PianoStaves,
  octaveSigns: OctaveSign[],
  timestamp: number,
): StepNote[] {
  const hand = handOf(entry, staves);
  if (!hand) return [];
  const staffIndex =
    hand === "RightHand" ? staves.upperIndex : staves.lowerIndex;
  const octaveShift = octaveShiftAt(octaveSigns, staffIndex, timestamp);
  const notes: StepNote[] = [];
  for (const note of entry.Notes) {
    const midi = midiOf(note);
    if (midi === null) continue;
    const tie = note.NoteTie;
    const isTieStart = Boolean(tie && tie.StartNote === note);
    notes.push({
      midi,
      hand,
      durationWholeNotes:
        isTieStart && tie ? tie.Duration.RealValue : note.Length.RealValue,
      tiedFromPrevious: Boolean(tie) && !isTieStart,
      spelling: spellingOf(note.Pitch),
      voice: entry.ParentVoice.VoiceId,
      value: noteValueOf(note.NoteTypeXml),
      dots: note.DotsXml ?? 0,
      tuplet: note.NoteTuplet?.TupletLabelNumber,
      articulations: articulationsOf(entry),
      ornament: ornamentOf(entry),
      graceMidis: graceMidisOf(entry),
      octaveShift,
      isSpread: entry.Arpeggio !== undefined,
      tremolo: tremoloOf(note),
    });
  }
  return notes;
}

function graceMidisOf(entry: VoiceEntry): number[] {
  return graceEntriesOf(entry)
    .flatMap((grace) => grace.Notes.map(midiOf))
    .filter((midi) => midi !== null);
}

function tremoloOf(note: Note): Tremolo | undefined {
  const info = note.TremoloInfo;
  if (info?.tremoloBetweenNotesStart || info?.tremoloBetweenNotesStop)
    return "Alternating";
  return info && (info.tremoloStrokes > 0 || info.tremoloUnmeasured)
    ? "Repeated"
    : undefined;
}

/**
 * The printed rests that begin at a step, at most one per hand.
 * A hand that also has a note here, in another voice, is not resting.
 */
function restsOf(
  entries: VoiceEntry[],
  staves: PianoStaves,
  notes: StepNote[],
): StepRest[] {
  const rests = new Map<Hand, StepRest>();
  for (const entry of entries) {
    const hand = handOf(entry, staves);
    if (!hand || rests.has(hand) || notes.some((note) => note.hand === hand))
      continue;
    const note = entry.Notes.find(
      (candidate) => candidate.isRest() && candidate.PrintObject !== false,
    );
    if (note) rests.set(hand, restOf(note, hand));
  }
  return [...rests.values()];
}

function restOf(note: Note, hand: Hand): StepRest {
  const length = note.Length.RealValue;
  const measureLength = note.SourceMeasure?.Duration?.RealValue;
  return {
    hand,
    durationWholeNotes: length,
    value: noteValueOf(note.NoteTypeXml),
    dots: note.DotsXml ?? 0,
    wholeMeasure:
      Boolean(note.IsWholeMeasureRest) ||
      (measureLength !== undefined &&
        Math.abs(length - measureLength) < LENGTH_TOLERANCE),
  };
}
