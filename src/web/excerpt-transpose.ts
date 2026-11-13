import {
  LETTERS,
  midiOf,
  type Pitch,
  readPitch,
  writePitch,
} from "#web/excerpt-pitch.ts";

/** The letters of major keys' tonics in order of their key signatures, from one flat (F) to five sharps (B). */
const TONICS_BY_FIFTHS = "FCGDAEB";

const ACCIDENTAL_NAMES: Record<number, string> = {
  [-2]: "flat-flat",
  [-1]: "flat",
  0: "natural",
  1: "sharp",
  2: "double-sharp",
};

/**
 * Moves every pitch in the measures by `semitones` and rewrites the key signatures so that the first becomes `targetFifths`
 * (the number of sharps, or flats when negative). Each note keeps its degree in the scale; rests are left alone.
 */
export function transposeMeasures(
  measures: Element[],
  semitones: number,
  targetFifths: number,
) {
  const fifths = measures.flatMap((measure) => [
    ...measure.querySelectorAll(":scope > attributes > key > fifths"),
  ]);
  const sourceFifths = Number(fifths[0]?.textContent ?? 0);
  const steps = diatonicSteps(semitones, sourceFifths, targetFifths);
  for (const element of fifths)
    element.textContent = String(
      Number(element.textContent) + targetFifths - sourceFifths,
    );
  for (const measure of measures)
    for (const note of measure.querySelectorAll(":scope > note"))
      transposeNote(note, semitones, steps);
}

/**
 * The number of letters a transposition moves each note by: the distance between the two keys' tonic letters,
 * taken in the direction and octave that the semitone count implies.
 */
export function diatonicSteps(
  semitones: number,
  sourceFifths: number,
  targetFifths: number,
): number {
  const tonicIndex = (fifths: number) =>
    LETTERS.indexOf(TONICS_BY_FIFTHS.charAt(modulo(fifths + 1, 7)));
  const withinOctave = modulo(
    tonicIndex(targetFifths) - tonicIndex(sourceFifths),
    7,
  );
  const octaves = Math.round((semitones * 7) / 12 / 7 - withinOctave / 7);
  return withinOctave + 7 * octaves;
}

/** Moves a pitch by `semitones`, spelling it on the letter `steps` letters away. */
export function transposePitch(
  pitch: Pitch,
  semitones: number,
  steps: number,
): Pitch {
  const letterIndex = LETTERS.indexOf(pitch.step) + steps;
  const step = LETTERS.charAt(modulo(letterIndex, 7));
  const octave = pitch.octave + Math.floor(letterIndex / 7);
  const natural = midiOf({ step, alter: 0, octave });
  return { step, alter: midiOf(pitch) + semitones - natural, octave };
}

function transposeNote(note: Element, semitones: number, steps: number) {
  const pitch = readPitch(note);
  if (!pitch) return;
  const moved = transposePitch(pitch, semitones, steps);
  writePitch(note, moved);
  const accidental = note.querySelector(":scope > accidental");
  if (accidental)
    accidental.textContent = ACCIDENTAL_NAMES[moved.alter] ?? "natural";
}

function modulo(value: number, divisor: number): number {
  return ((value % divisor) + divisor) % divisor;
}
