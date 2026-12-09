/** How a key played at a step would be written there. */

import { modBy } from "#core/basics.ts";
import * as Pitch from "#state/scales/pitch.ts";
import type { Letter, Spelling } from "#state/score/key.ts";
import type { Note } from "#state/score/step.ts";

/** The letters along the line of fifths, from the F a fifth below C. */
const LINE_OF_FIFTHS: readonly Letter[] = ["F", "C", "G", "D", "A", "E", "B"];

/**
 * A played key as written: its pitch, and the alteration to print before it as an accidental,
 * or `undefined` when the key signature and the notes before it already give that alteration.
 */
export type PlayedKeySpelling = Readonly<{
  pitch: Pitch.Pitch;
  accidental: number | undefined;
}>;

/**
 * How a key would be written under a key signature of `fifths` sharps (positive) or flats (negative),
 * after `earlierNotes`, the notes written before it on its staff in its measure, in order.
 * It is spelled as the last of those notes of the same pitch class, or else as the spelling nearest the signature's scale.
 * Like a written accidental, an earlier note's alteration holds for its letter in its octave.
 */
export function spellPlayedKey(
  midi: number,
  fifths: number,
  earlierNotes: readonly Note[],
): PlayedKeySpelling {
  const earlier = earlierNotes.flatMap(writtenPitch);
  const spelling =
    earlier.filter((pitch) => isSamePitchClass(pitch, midi)).at(-1)?.spelling ??
    nearestSpelling(fifths, midi);
  const pitch = Pitch.withSpelling(spelling, midi);
  const inEffect =
    earlier.filter((each) => isSamePlace(each, pitch)).at(-1)?.spelling
      .alteration ?? signatureAlteration(fifths, spelling.letter);
  return {
    pitch,
    accidental:
      inEffect === spelling.alteration ? undefined : spelling.alteration,
  };
}

/** The written pitch of a note, as it sounds. */
export function writtenPitch(note: Note): Pitch.Pitch[] {
  const letter = LINE_OF_FIFTHS.find((each) => each === note.spelling.letter);
  if (letter === undefined) return [];
  return [
    Pitch.withSpelling({ letter, alteration: note.spelling.alter }, note.midi),
  ];
}

/**
 * The spelling of a key that lies nearest, along the line of fifths, to the middle of the signature's scale.
 * Of two equally near, it takes the flat one under a flat signature and otherwise the sharp one.
 */
function nearestSpelling(fifths: number, midi: number): Spelling {
  const center = fifths + 2;
  const first = modBy(12, 7 * midi);
  const candidates = [-2, -1, 0, 1, 2].map((turns) => first + 12 * turns);
  const nearest = candidates.reduce((best, each) => {
    const distance = Math.abs(each - center);
    const bestDistance = Math.abs(best - center);
    if (distance !== bestDistance) return distance < bestDistance ? each : best;
    return fifths < 0 === each < best ? each : best;
  });
  return spellingOnLineOfFifths(nearest);
}

/** The note a number of perfect fifths above C, counting downwards for negative numbers. */
function spellingOnLineOfFifths(fifthsAboveC: number): Spelling {
  return {
    letter: LINE_OF_FIFTHS[modBy(7, fifthsAboveC + 1)] ?? "C",
    alteration: Pitch.floorDiv(fifthsAboveC + 1, 7),
  };
}

/** The alteration a key signature gives a letter. */
function signatureAlteration(fifths: number, letter: Letter): number {
  const position = LINE_OF_FIFTHS.indexOf(letter) - 1;
  return Pitch.floorDiv(fifths + 5 - position, 7);
}

function isSamePitchClass(pitch: Pitch.Pitch, midi: number): boolean {
  return modBy(12, Pitch.midi(pitch)) === modBy(12, midi);
}

function isSamePlace(first: Pitch.Pitch, second: Pitch.Pitch): boolean {
  return (
    first.octave === second.octave &&
    first.spelling.letter === second.spelling.letter
  );
}
