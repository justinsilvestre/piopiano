import {
  ClefInstruction,
  MusicPartManagerIterator,
  type MusicSheet,
  type Note,
  type OpenSheetMusicDisplay,
  type SourceMeasure,
  type SourceStaffEntry,
  type VoiceEntry,
} from "opensheetmusicdisplay";
import { pianoStaffIds } from "./piano-staves";
import { type KeySignature, keySignatureOf } from "./score-measures";
import {
  type Articulation,
  articulationsOf,
  type Clef,
  clefOf,
  type NoteValue,
  noteValueOf,
  type OctaveSign,
  type Ornament,
  octaveShiftAt,
  octaveSignsOf,
  ornamentOf,
  type Spelling,
  spellingOf,
} from "./score-notation";

/** OSMD counts octaves from a different origin than MIDI does. */
const MIDI_OFFSET = 12;
const DEFAULT_BPM = 120;
/** How far apart two lengths in whole notes may be and still count as equal. */
const LENGTH_TOLERANCE = 1e-6;

type Hand = "right" | "left";
type StepNote = {
  midi: number;
  hand: Hand;
  duration: number;
  tiedFromPrevious: boolean;
  spelling: Spelling;
  voice: number;
  value: NoteValue;
  dots: number;
  tuplet: number | null;
  articulations: Articulation[];
  ornament: Ornament | null;
  octaveShift: number;
  isSpread: boolean;
};
type StepRest = {
  hand: Hand;
  durationWholeNotes: number;
  value: NoteValue;
  dots: number;
  wholeMeasure: boolean;
};
type Clefs = { upper: Clef; lower: Clef };
export type Step = {
  index: number;
  measureIndex: number;
  measureNumber: number;
  timestamp: number;
  measureStart: number;
  beatLength: number;
  bpm: number;
  keySignature: KeySignature;
  timeSignature: { beats: number; beatType: number };
  clefs: Clefs;
  notes: StepNote[];
  rests: StepRest[];
};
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
  const iterator = new MusicPartManagerIterator(sheet);
  const steps: Step[] = [];
  let keySignature: KeySignature = { fifths: 0, mode: null };
  // A staff whose clef the score never states is drawn in treble clef.
  let clefs: Clefs = { upper: "treble", lower: "treble" };
  let previousMeasure: SourceMeasure | null = null;
  while (!iterator.EndReached) {
    const measure = iterator.CurrentMeasure;
    const entries = iterator.CurrentVoiceEntries;
    const keyInstruction = measure.getKeyInstruction(staves.upperIndex);
    if (keyInstruction) keySignature = keySignatureOf(keyInstruction);
    if (measure !== previousMeasure)
      clefs = barlineClefsAfter(
        barlineClefsAfter(
          clefs,
          previousMeasure?.LastInstructionsStaffEntries ?? [],
          staves,
        ),
        measure.FirstInstructionsStaffEntries,
        staves,
      );
    clefs = clefsAfter(clefs, staffEntriesOf(entries), staves);
    const timestamp = iterator.currentTimeStamp.RealValue;
    const notes = entries.flatMap((entry) =>
      notesOf(entry, staves, octaveSigns, timestamp),
    );
    const signature = measure.ActiveTimeSignature;
    steps.push({
      index: steps.length,
      measureIndex: measureIndexes.get(measure) ?? -1,
      measureNumber: measure.MeasureNumber,
      timestamp,
      measureStart: measure.AbsoluteTimestamp.RealValue,
      beatLength: 1 / (signature?.Denominator || 4),
      bpm:
        iterator.CurrentBpm > 0
          ? iterator.CurrentBpm
          : sheet.DefaultStartTempoInBpm || DEFAULT_BPM,
      keySignature,
      timeSignature: {
        beats: signature?.Numerator || 4,
        beatType: signature?.Denominator || 4,
      },
      clefs,
      notes,
      rests: restsOf(entries, staves, notes),
    });
    previousMeasure = measure;
    iterator.moveToNext();
  }
  return steps;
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

function staffEntriesOf(entries: VoiceEntry[]): SourceStaffEntry[] {
  return [...new Set(entries.map((entry) => entry.ParentSourceStaffEntry))];
}

/**
 * Applies the clefs stated at a barline: at the start of a measure, or at the end of the measure before, where a change at the start of the next measure is kept.
 * The staff entries holding them are listed by the position of their staff among all the sheet's staves, and do not name their staff themselves.
 */
function barlineClefsAfter(
  clefs: Clefs,
  instructions: (SourceStaffEntry | undefined)[],
  staves: PianoStaves,
): Clefs {
  const clefAt = (index: number) =>
    instructions[index]?.Instructions.find(
      (instruction) => instruction instanceof ClefInstruction,
    );
  const upper = clefAt(staves.upperIndex);
  const lower = clefAt(staves.lowerIndex);
  return {
    upper: upper ? clefOf(upper) : clefs.upper,
    lower: lower ? clefOf(lower) : clefs.lower,
  };
}

/** Applies the clef changes found in some staff entries to the clefs in effect on the piano's staves. */
function clefsAfter(
  clefs: Clefs,
  staffEntries: (SourceStaffEntry | undefined)[],
  staves: PianoStaves,
): Clefs {
  let { upper, lower } = clefs;
  staffEntries.forEach((staffEntry) => {
    const clef = staffEntry?.Instructions.find(
      (instruction) => instruction instanceof ClefInstruction,
    );
    if (!clef || !staffEntry) return;
    const index = staffEntry.ParentStaff?.idInMusicSheet;
    if (index === staves.rightId) upper = clefOf(clef);
    else if (index !== undefined && staves.ids.has(index)) lower = clefOf(clef);
  });
  return { upper, lower };
}

function handOf(entry: VoiceEntry, staves: PianoStaves): Hand | null {
  if (entry.IsGrace) return null;
  const staffId = entry.ParentSourceStaffEntry?.ParentStaff?.idInMusicSheet;
  if (staffId === undefined || !staves.ids.has(staffId)) return null;
  return staffId === staves.rightId ? "right" : "left";
}

function notesOf(
  entry: VoiceEntry,
  staves: PianoStaves,
  octaveSigns: OctaveSign[],
  timestamp: number,
): StepNote[] {
  const hand = handOf(entry, staves);
  if (!hand) return [];
  const staffIndex = hand === "right" ? staves.upperIndex : staves.lowerIndex;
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
      duration:
        isTieStart && tie ? tie.Duration.RealValue : note.Length.RealValue,
      tiedFromPrevious: Boolean(tie) && !isTieStart,
      spelling: spellingOf(note.Pitch),
      voice: entry.ParentVoice.VoiceId,
      value: noteValueOf(note.NoteTypeXml),
      dots: note.DotsXml ?? 0,
      tuplet: note.NoteTuplet?.TupletLabelNumber ?? null,
      articulations: articulationsOf(entry),
      ornament: ornamentOf(entry),
      octaveShift,
      isSpread: entry.Arpeggio !== undefined,
    });
  }
  return notes;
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
