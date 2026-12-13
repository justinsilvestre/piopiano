/**
 * Small builders for steps and notes used across tests.
 * Unless a builder says otherwise, steps are in 4/4 under treble and bass clefs,
 * and notes are undotted quarter notes in voice 1, spelled with sharps.
 */
import { idiv, modBy } from "#core/basics.ts";
import type { Hand } from "#state/score/hand.ts";
import type { Mode } from "#state/score/keySignature.ts";
import * as KeySignature from "#state/score/keySignature.ts";
import type {
  Articulation,
  NoteValue,
  Ornament,
  Spelling,
} from "#state/score/notation.ts";
import type { Note, Rest, Step } from "#state/score/step.ts";
import type { HandPart } from "#state/sightReading/analysis.ts";
import type { HandFit } from "#state/sightReading/level.ts";

/** The measurements of a hand that plays a plain tune of quarter notes within a fifth, sounding on every downbeat and ending on a note of the key. */
export const handFit = {
  span: 7,
  longestLeap: 2,
  notesPerMeasure: 4,
  legerLines: 0,
  isInUsualClef: true,
  distinctPitches: 5,
  repeatedMeasures: 0,
  busiestHalfNote: 2,
  shortestValue: 0.25,
  offBeatAlone: 0,
  movesWhileHolding: 0,
  restShare: 0,
  silentDownbeats: 0,
  endsOnChromatic: false,
  endsOnLeadingNote: false,
  stepwiseShare: 1,
  commonestFigure: 1,
  leadingRest: 0,
  startsOnTail: false,
  endsOnPickup: false,
  endsMidRun: false,
  measurePrints: [],
} satisfies HandFit;

export function step(
  index: number,
  timestamp: number,
  notes: readonly Note[],
): Step {
  return {
    index,
    measureIndex: idiv(index, 4),
    measureNumber: 1 + idiv(index, 4),
    timestamp,
    measureStart: Math.floor(timestamp),
    performedAt: timestamp,
    beatLength: 0.25,
    bpm: 120,
    keySignature: KeySignature.none,
    timeSignature: { beats: 4, beatType: 4 },
    clefs: { upper: "Treble", lower: "Bass" },
    notes,
    rests: [],
    marksTempoChange: false,
    marksDynamic: false,
  };
}

/** A step at which no note begins. */
export function rest(index: number, timestamp: number): Step {
  return step(index, timestamp, []);
}

/** A step at which the given rests begin and no note does. */
export function resting(
  index: number,
  timestamp: number,
  rests: readonly Rest[],
): Step {
  return { ...step(index, timestamp, []), rests };
}

/** A rest of the given value in one hand, lasting as long as that value. */
export function handRest(hand: Hand, value: NoteValue): Rest {
  return {
    hand,
    durationWholeNotes: wholeNotesOf(value, 0),
    value,
    dots: 0,
    wholeMeasure: false,
  };
}

/** Gives a step a time signature, as beats and the note value of one beat, and the matching beat length. */
export function inTime(beats: number, beatType: number, given: Step): Step {
  return {
    ...given,
    timeSignature: { beats, beatType },
    beatLength: 1 / beatType,
  };
}

export function note(hand: Hand, midi: number): Note {
  return lasting(0.25, hand, midi);
}

/** A note lasting the given fraction of a whole note. */
export function lasting(wholeNotes: number, hand: Hand, midi: number): Note {
  return {
    midi,
    hand,
    durationWholeNotes: wholeNotes,
    tiedFromPrevious: false,
    spelling: spellingOf(midi),
    voice: 1,
    value: "Quarter",
    dots: 0,
    tuplet: undefined,
    articulations: [],
    ornament: undefined,
    graceMidis: [],
    octaveShift: 0,
    isSpread: false,
    tremolo: undefined,
  };
}

/** A note written with the given value and number of dots, lasting as long as they say. */
export function valued(
  value: NoteValue,
  dots: number,
  hand: Hand,
  midi: number,
): Note {
  const plain = lasting(wholeNotesOf(value, dots), hand, midi);
  return { ...plain, value, dots };
}

export function articulated(
  articulations: readonly Articulation[],
  hand: Hand,
  midi: number,
): Note {
  return { ...note(hand, midi), articulations };
}

export function ornamented(ornament: Ornament, given: Note): Note {
  return { ...given, ornament };
}

/** A note led into by grace notes on the given keys. */
export function graced(graceMidis: readonly number[], given: Note): Note {
  return { ...given, ornament: "GraceNotes", graceMidis };
}

export function tied(hand: Hand, midi: number): Note {
  return { ...note(hand, midi), tiedFromPrevious: true };
}

/** A note under an octave sign that moves it the given number of octaves. */
export function shifted(octaves: number, hand: Hand, midi: number): Note {
  return { ...note(hand, midi), octaveShift: octaves };
}

/** A chord marked to be played quickly from the bottom up. */
export function spread(hand: Hand, midis: readonly number[]): readonly Note[] {
  return midis.map((midi) => ({ ...note(hand, midi), isSpread: true }));
}

/** Gives a step the tempo in effect, in quarter notes per minute. */
export function withTempo(bpm: number, given: Step): Step {
  return { ...given, bpm };
}

export function chord(hand: Hand, midis: readonly number[]): readonly Note[] {
  return midis.map((midi) => note(hand, midi));
}

/** Spells a MIDI note number with sharps, so that 61 is C-sharp. */
function spellingOf(midi: number): Spelling {
  switch (modBy(12, midi)) {
    case 0:
      return { letter: "C", alter: 0 };
    case 1:
      return { letter: "C", alter: 1 };
    case 2:
      return { letter: "D", alter: 0 };
    case 3:
      return { letter: "D", alter: 1 };
    case 4:
      return { letter: "E", alter: 0 };
    case 5:
      return { letter: "F", alter: 0 };
    case 6:
      return { letter: "F", alter: 1 };
    case 7:
      return { letter: "G", alter: 0 };
    case 8:
      return { letter: "G", alter: 1 };
    case 9:
      return { letter: "A", alter: 0 };
    case 10:
      return { letter: "A", alter: 1 };
    default:
      return { letter: "B", alter: 0 };
  }
}

/** The length of a written value with dots, in whole notes: each dot adds half of what the previous one added. */
function wholeNotesOf(value: NoteValue, dots: number): number {
  return baseWholeNotes(value) * (2 - 0.5 ** dots);
}

function baseWholeNotes(value: NoteValue): number {
  switch (value) {
    case "Whole":
      return 1;
    case "Half":
      return 0.5;
    case "Quarter":
      return 0.25;
    case "Eighth":
      return 0.125;
    case "Sixteenth":
      return 0.0625;
    case "ThirtySecond":
      return 0.03125;
    case "OtherValue":
      return 0.25;
  }
}

/** One hand's part of a candidate with the given patterns, in the given mode, striking every pitch class. */
export function handPart(
  patternIds: readonly string[],
  mode: Mode | undefined = "Major",
): HandPart {
  return { patternIds, mode, pitchClasses: 0xfff };
}
