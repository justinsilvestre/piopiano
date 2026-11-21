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
import { type PianoParts, staffIdsByHand } from "#web/piano-staves.ts";
import { clefsAt, clefTimeline } from "#web/score-clefs.ts";
import { dynamicMarks } from "#web/score-dynamic-marks.ts";
import { keySignatureOf } from "#web/score-measures.ts";
import {
  articulationsOf,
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

/**
 * One of the piano's staves: the hand that plays it, its position among all the sheet's staves,
 * and the number added to its voices' numbers, which keeps them apart from the voices of the parts above it in the same hand.
 */
type PianoStaff = { hand: Hand; index: number; voiceOffset: number };

/** The piano's staves by their ids in the sheet, and the position among all the sheet's staves of the first of them. */
type PianoStaves = { byId: Map<number, PianoStaff>; upperIndex: number };

const HANDS: Hand[] = ["RightHand", "LeftHand"];

/**
 * Walks the sheet in performance order and records, for each cursor position, the notes and rests that begin there.
 * Only the piano's notes are kept, each with the hand its staff belongs to (see `staffIdsByHand`).
 * The piano is found among the score's parts unless `parts` says that every part is the piano's.
 */
export function extractSteps(
  osmd: OpenSheetMusicDisplay,
  parts: PianoParts = "PianoOnly",
): Step[] {
  const sheet = osmd.Sheet;
  const staves = pianoStavesOf(sheet, parts);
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

function pianoStavesOf(sheet: MusicSheet, parts: PianoParts): PianoStaves {
  const idsByHand = staffIdsByHand(
    sheet.Instruments.map((instrument) => ({
      name: instrument.Name,
      staffIds: instrument.Staves.map((staff) => staff.idInMusicSheet),
    })),
    parts,
  );
  const byId = new Map<number, PianoStaff>();
  for (const hand of HANDS) {
    let voiceOffset = 0;
    for (const instrument of sheet.Instruments) {
      const played = instrument.Staves.filter((staff) =>
        idsByHand[hand].includes(staff.idInMusicSheet),
      );
      for (const staff of played)
        byId.set(staff.idInMusicSheet, {
          hand,
          index: sheet.Staves.indexOf(staff),
          voiceOffset,
        });
      if (played.length > 0)
        voiceOffset += Math.max(
          0,
          ...instrument.Voices.map((voice) => voice.VoiceId),
        );
    }
  }
  return { byId, upperIndex: firstStaffIndexOf(sheet) };
}

/** Which of the piano's staves a staff of the sheet is, given its position among all the sheet's staves. */
function roleOf(
  staffIndex: number,
  sheet: MusicSheet,
  staves: PianoStaves,
): keyof Clefs | null {
  const id = sheet.Staves[staffIndex]?.idInMusicSheet;
  const hand = id === undefined ? undefined : staves.byId.get(id)?.hand;
  if (!hand) return null;
  return hand === "RightHand" ? "upper" : "lower";
}

/** The piano's staff that the entry is written on, unless it is a grace note or another instrument's. */
function staffOf(
  entry: VoiceEntry,
  staves: PianoStaves,
): PianoStaff | undefined {
  if (entry.IsGrace) return undefined;
  const staffId = entry.ParentSourceStaffEntry?.ParentStaff?.idInMusicSheet;
  return staffId === undefined ? undefined : staves.byId.get(staffId);
}

function notesOf(
  entry: VoiceEntry,
  staves: PianoStaves,
  octaveSigns: OctaveSign[],
  timestamp: number,
): StepNote[] {
  const staff = staffOf(entry, staves);
  if (!staff) return [];
  const octaveShift = octaveShiftAt(octaveSigns, staff.index, timestamp);
  const notes: StepNote[] = [];
  for (const note of entry.Notes) {
    const midi = midiOf(note);
    if (midi === null) continue;
    const tie = note.NoteTie;
    const isTieStart = Boolean(tie && tie.StartNote === note);
    notes.push({
      midi,
      hand: staff.hand,
      durationWholeNotes:
        isTieStart && tie ? tie.Duration.RealValue : note.Length.RealValue,
      tiedFromPrevious: Boolean(tie) && !isTieStart,
      spelling: spellingOf(note.Pitch),
      voice: entry.ParentVoice.VoiceId + staff.voiceOffset,
      value: noteValueOf(note.NoteTypeXml),
      dots: note.DotsXml ?? 0,
      tuplet: note.NoteTuplet?.TupletLabelNumber,
      articulations: articulationsOf(entry),
      ornament: ornamentOf(entry),
      octaveShift,
      isSpread: entry.Arpeggio !== undefined,
      tremolo: tremoloOf(note),
    });
  }
  return notes;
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
    const hand = staffOf(entry, staves)?.hand;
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
