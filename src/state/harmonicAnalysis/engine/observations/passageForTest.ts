/** Short passages written out for tests, as score steps in 4/4 with no key signature. */
import type { Hand } from "#state/score/hand.ts";
import type { Note, Step } from "#state/score/step.ts";

/** A note as "C5", "F#4", or "Bb3", lasting `length` whole notes, in the right hand unless given, in the hand's first notated voice unless given. */
export type TestNote = Readonly<{
  name: string;
  length: number;
  hand?: Hand;
  voice?: number;
}>;

/** A moment of the passage: its time in whole notes from the start, and the notes that begin there. */
export type TestEvent = Readonly<{ at: number; notes: readonly TestNote[] }>;

export function stepsOf(events: readonly TestEvent[]): readonly Step[] {
  return events.map(({ at, notes }, index) => ({
    index,
    measureIndex: Math.floor(at),
    measureNumber: Math.floor(at) + 1,
    timestamp: at,
    measureStart: Math.floor(at),
    performedAt: at,
    beatLength: 0.25,
    bpm: 100,
    keySignature: { fifths: 0, mode: undefined },
    timeSignature: { beats: 4, beatType: 4 },
    clefs: { upper: "Treble", lower: "Bass" },
    notes: notes.map(noteOf),
    rests: [],
    marksTempoChange: false,
    marksDynamic: false,
  }));
}

/** A melody of quarter notes in the right hand, one per beat, over nothing. */
export function melody(...names: readonly string[]): readonly TestEvent[] {
  return names.map((name, index) => ({
    at: index / 4,
    notes: [{ name, length: 0.25 }],
  }));
}

const LETTER_SEMITONES: Readonly<Record<string, number>> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};

function noteOf({ name, length, hand, voice }: TestNote): Note {
  const [, letter = "C", accidental = "", octave = "4"] =
    /^([A-G])(#|b)?(-?\d)$/.exec(name) ?? [];
  const alter = accidental === "#" ? 1 : accidental === "b" ? -1 : 0;
  return {
    midi: 12 * (Number(octave) + 1) + (LETTER_SEMITONES[letter] ?? 0) + alter,
    hand: hand ?? "RightHand",
    durationWholeNotes: length,
    tiedFromPrevious: false,
    spelling: { letter, alter },
    voice: voice ?? (hand === "LeftHand" ? 5 : 1),
    value: "Quarter",
    dots: 0,
    tuplet: undefined,
    articulations: [],
    ornament: undefined,
    octaveShift: 0,
    isSpread: false,
    tremolo: undefined,
  };
}
