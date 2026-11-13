/**
 * Identifies the music of an excerpt whatever key it is in, so that a passage a piece plays more than once,
 * as a repeated verse or a theme brought back in another key, can be offered as one excerpt.
 * Each measure is printed once, and the print of a run of measures is made from theirs.
 */
import { modBy } from "#core/basics.ts";
import type { Hand } from "#state/score/hand.ts";
import type { Note, Step } from "#state/score/step.ts";

/**
 * The print of one measure's music. `hash` is made from where each note falls from the start of the measure, how long it lasts, which hand plays it,
 * whether it is tied over, and its MIDI number. Every number a note adds is multiplied by a power of 31,
 * so `pitchWeight`, what a note one semitone higher everywhere adds, lets the pitches be measured from any note afterwards.
 * `firstMidi` is the measure's first note.
 */
export type Print = Readonly<{
  hash: number;
  pitchWeight: number;
  firstMidi: number | undefined;
}>;

export function ofMeasure(steps: readonly Step[]): Print {
  const start = steps[0]?.measureStart ?? 0;
  const values = steps.flatMap((step) =>
    step.notes.flatMap((note) => noteValues(start, step, note)),
  );
  let hash = seed;
  for (const value of values) hash = mix(value, hash);
  let pitchWeight = 0;
  for (let index = 0; index < values.length; index++)
    pitchWeight = mix(boolToInt(modBy(5, index) === 2), pitchWeight);
  return {
    hash,
    pitchWeight,
    firstMidi: steps.flatMap((step) => step.notes)[0]?.midi,
  };
}

const seed = 17;

function noteValues(start: number, step: Step, note: Note): number[] {
  return [
    ticks(step.timestamp - start),
    ticks(note.durationWholeNotes),
    note.midi,
    handNumber(note.hand),
    boolToInt(note.tiedFromPrevious),
  ];
}

/**
 * A measure's print as a number, with pitches measured from the given one, so that the same music in another key gives the same number
 * when it is measured from the corresponding note.
 */
export function measurePrint(reference: number, print: Print): number {
  return modBy(
    modulus,
    print.hash - modBy(modulus, reference * print.pitchWeight),
  );
}

/**
 * A number for the music of a run of measures, given their prints in order, with pitches measured from its first note.
 * Runs with the same music, moved to any key, give the same number, and a run with no notes gives 0.
 */
export function ofRun(prints: readonly Print[]): number {
  const reference = prints.find(
    (print) => print.firstMidi !== undefined,
  )?.firstMidi;
  if (reference === undefined) return 0;
  let total = seed;
  for (const print of prints)
    total = add(measurePrint(reference, print), total);
  return total;
}

/**
 * Adds a measure's print, as `measurePrint` gives it, to the number for the measures before it, as `ofRun` does.
 */
export function add(value: number, hash: number): number {
  return mix(value, hash);
}

/**
 * Folds a number into the hash, keeping it well within the integers that JavaScript represents exactly.
 */
function mix(value: number, hash: number): number {
  return modBy(modulus, hash * 31 + value);
}

const modulus = 2147483647;

/**
 * A length in whole notes as a whole number of 1/192 parts, which counts triplets exactly.
 */
function ticks(wholeNotes: number): number {
  return Math.round(wholeNotes * 192);
}

function handNumber(hand: Hand): number {
  return hand === "RightHand" ? 1 : 2;
}

function boolToInt(flag: boolean): number {
  return flag ? 1 : 0;
}
