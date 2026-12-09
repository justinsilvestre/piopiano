/**
 * A written note and the arithmetic that spells and places it.
 */
import { idiv, modBy } from "#core/basics.ts";
import type { Letter, Spelling } from "#state/score/key.ts";

/** A written note: its spelling and its octave, numbered so that middle C is in octave 4. */
export type Pitch = Readonly<{
  spelling: Spelling;
  octave: number;
}>;

/** Which way a line is moving when it reaches a note, which can decide how the note is spelled. */
export type Direction = "Up" | "Down";

const letters: readonly (readonly [Letter, number])[] = [
  ["C", 0],
  ["D", 2],
  ["E", 4],
  ["F", 5],
  ["G", 7],
  ["A", 9],
  ["B", 11],
];

/** The MIDI note number of the sound, where middle C is 60. */
export function midi(pitch: Pitch): number {
  return (
    12 * (pitch.octave + 1) +
    letterSemitones(pitch.spelling.letter) +
    pitch.spelling.alteration
  );
}

/** The number of letter names the note lies above the C of octave 0, which tells where it sits on a staff. */
export function staffPosition(pitch: Pitch): number {
  return 7 * pitch.octave + letterIndex(pitch.spelling.letter);
}

/** The note at a staff position that sounds a MIDI note number, with whatever alteration that takes. */
export function spelled(position: number, midiNumber: number): Pitch {
  const letter = letterAt(modBy(7, position));
  const octave = floorDiv(position, 7);
  return {
    spelling: {
      letter,
      alteration: midiNumber - 12 * (octave + 1) - letterSemitones(letter),
    },
    octave,
  };
}

/** The note with a given spelling that sounds a MIDI note number. */
export function withSpelling(spelling: Spelling, midiNumber: number): Pitch {
  return {
    spelling,
    octave:
      floorDiv(
        midiNumber - spelling.alteration - letterSemitones(spelling.letter),
        12,
      ) - 1,
  };
}

/** A MIDI note number spelled with no accidental when it is a white key, and otherwise with a sharp going up or a flat going down. */
export function plainSpelling(direction: Direction, midiNumber: number): Pitch {
  const neighbor = direction === "Up" ? midiNumber - 1 : midiNumber + 1;
  const position = naturalPosition(midiNumber);
  if (position !== undefined) return spelled(position, midiNumber);
  const neighborPosition = naturalPosition(neighbor);
  if (neighborPosition !== undefined)
    return spelled(neighborPosition, midiNumber);
  return spelled(0, midiNumber);
}

export function transpose(octaves: number, pitch: Pitch): Pitch {
  return { ...pitch, octave: pitch.octave + octaves };
}

/** Division that rounds down, also for negative numbers. */
export function floorDiv(dividend: number, divisor: number): number {
  return idiv(dividend - modBy(divisor, dividend), divisor);
}

/** The staff position of a MIDI note number that is a white key. */
function naturalPosition(midiNumber: number): number | undefined {
  const found = letters.find(
    ([, semitones]) => semitones === modBy(12, midiNumber),
  );
  return found === undefined
    ? undefined
    : 7 * (floorDiv(midiNumber, 12) - 1) + letterIndex(found[0]);
}

function letterIndex(letter: Letter): number {
  const index = letters.findIndex(([each]) => each === letter);
  return index === -1 ? 0 : index;
}

function letterAt(index: number): Letter {
  return letters[index]?.[0] ?? "C";
}

function letterSemitones(letter: Letter): number {
  return letters.find(([each]) => each === letter)?.[1] ?? 0;
}
