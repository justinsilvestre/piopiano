/** Pitch classes and spelled pitches, as the analysis names and compares them. */
import type { Spelling } from "#state/score/notation.ts";

/** A pitch without its octave, from 0 for C to 11 for B. */
export type PitchClass = number;

const LETTERS = ["C", "D", "E", "F", "G", "A", "B"] as const;
const NATURAL_PITCH_CLASSES = [0, 2, 4, 5, 7, 9, 11] as const;
/** The position of each letter on the circle of fifths, counted from C. */
const LETTER_FIFTHS = [0, 2, 4, -1, 1, 3, 5] as const;

export function letterIndexOf(spelling: Spelling): number {
  return Math.max(0, LETTERS.indexOf(spelling.letter as never));
}

export function pitchClassOf(spelling: Spelling): PitchClass {
  return modulo(
    (NATURAL_PITCH_CLASSES[letterIndexOf(spelling)] ?? 0) + spelling.alter,
    12,
  );
}

/** How many fifths above C the spelled pitch lies: 1 for G, -1 for F, 7 for C♯. */
export function fifthsOf(spelling: Spelling): number {
  return (LETTER_FIFTHS[letterIndexOf(spelling)] ?? 0) + 7 * spelling.alter;
}

/** The spelled pitch a given number of letters and semitones above another, which may be negative. */
export function transposed(
  spelling: Spelling,
  letters: number,
  semitones: number,
): Spelling {
  const letterIndex = modulo(letterIndexOf(spelling) + letters, 7);
  const target = modulo(pitchClassOf(spelling) + semitones, 12);
  const natural = NATURAL_PITCH_CLASSES[letterIndex] ?? 0;
  return {
    letter: LETTERS[letterIndex] ?? "C",
    alter: modulo(target - natural + 6, 12) - 6,
  };
}

/** The spelled pitch as written in text, such as "F♯" or "B♭". */
export function nameOf(spelling: Spelling): string {
  return `${spelling.letter}${accidentalOf(spelling.alter)}`;
}

/** Whether two pitches are a half step or a whole step apart. */
export function isStep(midi: number, otherMidi: number): boolean {
  const distance = Math.abs(midi - otherMidi);
  return distance === 1 || distance === 2;
}

export function modulo(value: number, divisor: number): number {
  return ((value % divisor) + divisor) % divisor;
}

function accidentalOf(alter: number): string {
  if (alter === 0) return "";
  const symbol = alter > 0 ? "♯" : "♭";
  return symbol.repeat(Math.abs(alter));
}
