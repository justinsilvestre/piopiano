/**
 * Detectors for written accidentals and for the range a hand covers.
 * Each either returns the notes a pattern covers in an excerpt, or an empty list when the pattern is absent,
 * or tells whether the pattern covers a struck note.
 */
import { idiv, indexes, modBy } from "#core/basics.ts";
import { map2, maximum, minimum } from "#core/list.ts";
import type { Hand } from "#state/score/hand.ts";
import type { Key, Letter } from "#state/score/key.ts";
import type { Clef } from "#state/score/notation.ts";
import type { Note, Step } from "#state/score/step.ts";
import type { NoteRef, Struck } from "#state/sightReading/detect.ts";
import * as Detect from "#state/sightReading/detect.ts";

/** The widest span, in semitones, of a five-finger position: a fifth. */
const fifth = 7;

/** Whether a struck note is under an 8va or 8vb sign. */
export function isUnderOctaveSign(each: Struck): boolean {
  return each.note.octaveShift !== 0;
}

/** Whether a struck note's written sharp or flat differs from what the key signature gives its letter. */
export function hasAccidental(each: Struck): boolean {
  return (
    each.note.spelling.alter !==
    keyAlter(each.step.keySignature.fifths, each.note.spelling.letter)
  );
}

/**
 * Whether a struck note sounds as one of the notes that a key signature with the given sharps (positive) or flats (negative) alters,
 * such as F sharp under one sharp. A note is judged by its pitch class, so that a transposed excerpt can be judged without its notes.
 */
export function isAlteredBySignature(fifths: number, each: Struck): boolean {
  return (alteredPitchClasses(fifths) & pitchClassesOf([each])) !== 0;
}

/** The pitch classes that a key signature with the given sharps or flats alters, as a bit set with bit 0 for C. */
export function alteredPitchClasses(fifths: number): number {
  const start = fifths > 0 ? 6 : 10;
  const step = fifths > 0 ? 7 : 5;
  let bits = 0;
  for (let index = 0; index < Math.abs(fifths); index++)
    bits |= 1 << modBy(12, start + step * index);
  return bits;
}

/** The pitch classes of the struck notes, as a bit set with bit 0 for C. */
export function pitchClassesOf(struck: readonly Struck[]): number {
  let bits = 0;
  for (const each of struck) bits |= 1 << modBy(12, each.note.midi);
  return bits;
}

/** The pitch classes of a bit set with bit 0 for C, moved up by the given number of semitones. */
export function transposedPitchClasses(
  semitones: number,
  pitchClasses: number,
): number {
  const shift = modBy(12, semitones);
  return ((pitchClasses << shift) | (pitchClasses >>> (12 - shift))) & 0xfff;
}

/** The sharp (1), flat (-1), or neither (0) that a key signature with the given sharps or flats applies to a letter. */
function keyAlter(count: number, letter: string): number {
  if (count > 0 && "FCGDAEB".slice(0, count).includes(letter)) return 1;
  if (count < 0 && "BEADGCF".slice(0, -count).includes(letter)) return -1;
  return 0;
}

/**
 * Whether a struck note's accidental raises the sixth or seventh note of a minor key, as music in minor keys usually does,
 * for example G sharp in A minor. The key is the one worked out from the notes, if one stands out.
 */
export function isRaisedInMinor(key: Key | undefined, each: Struck): boolean {
  if (key === undefined) return false;
  return (
    key.mode === "Minor" &&
    raisedLetters(key.tonic.letter).includes(each.note.spelling.letter) &&
    each.note.spelling.alter ===
      keyAlter(each.step.keySignature.fifths, each.note.spelling.letter) + 1
  );
}

/** Whether a struck note's accidental brings in a note from outside the key, rather than raising the sixth or seventh of a minor key. */
export function isChromatic(key: Key | undefined, each: Struck): boolean {
  return hasAccidental(each) && !isRaisedInMinor(key, each);
}

/** The letters of the sixth and seventh notes of the scale on a tonic. */
function raisedLetters(tonic: Letter): string[] {
  return [5, 6].map((degree) => {
    const index = modBy(7, letterIndex(tonic) + degree);
    return "CDEFGAB".slice(index, index + 1);
  });
}

function letterIndex(letter: Letter): number {
  switch (letter) {
    case "C":
      return 0;
    case "D":
      return 1;
    case "E":
      return 2;
    case "F":
      return 3;
    case "G":
      return 4;
    case "A":
      return 5;
    case "B":
      return 6;
  }
}

/** Whether a struck note is written on leger lines, as `legerLineCount` counts them. */
export function isOnLegerLines(each: Struck): boolean {
  return legerLineCount(each) > 0;
}

/** The most leger lines that any note struck in an excerpt is written on, as `legerLineCount` counts them. */
export function mostLegerLines(steps: readonly Step[]): number {
  return maximum(Detect.struck(steps).map(legerLineCount)) ?? 0;
}

/**
 * How many leger lines a struck note is written on, above or below its hand's staff under the clef in effect there.
 * A note under an octave sign is judged where it is printed.
 * Middle C counts as none, since five-finger positions at the first levels start or end on it.
 * A note on a staff in a clef other than treble or bass also counts as none.
 */
function legerLineCount({ step, note }: Struck): number {
  return linesOutside(clefOf(note.hand, step), staffPosition(note));
}

/** How many leger lines a struck note would be written on once moved by the given number of octaves, up when positive, counted as `legerLineCount` counts them. */
export function legerLinesMoved(
  octaves: number,
  { step, note }: Struck,
): number {
  return linesOutside(
    clefOf(note.hand, step),
    staffPosition(note) + 7 * octaves,
  );
}

/**
 * An estimate of how many leger lines a note needs in its hand's usual clef, treble for the right hand and bass for the left, given only its MIDI number.
 * A black key is read as a sharp.
 */
export function legerLinesInUsualClef(hand: Hand, midi: number): number {
  const clef: Clef = hand === "RightHand" ? "Treble" : "Bass";
  const letter =
    [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6].slice(modBy(12, midi))[0] ?? 0;
  return linesOutside(clef, 7 * (idiv(midi, 12) - 1) + letter);
}

function linesOutside(clef: Clef, position: number): number {
  const lines = outerLines(clef);
  if (lines === undefined) return 0;
  const [bottom, top] = lines;
  if (position === middleC) return 0;
  return (
    Math.max(0, idiv(position - top, 2)) +
    Math.max(0, idiv(bottom - position, 2))
  );
}

function clefOf(hand: Hand, step: Step): Clef {
  return hand === "RightHand" ? step.clefs.upper : step.clefs.lower;
}

/** The positions of a clef's bottom and top staff lines, counted as `staffPosition` counts them. */
function outerLines(clef: Clef): readonly [number, number] | undefined {
  switch (clef) {
    case "Treble":
      // E4 and F5
      return [30, 38];
    case "Bass":
      // G2 and A3
      return [18, 26];
    case "OtherClef":
      return undefined;
  }
}

const middleC = 28;

/** The printed position of a note, counted in lines and spaces upwards from the C four octaves below middle C. */
function staffPosition(note: Note): number {
  const natural = note.midi - 12 * note.octaveShift - note.spelling.alter;
  return 7 * (idiv(natural, 12) - 1) + spelledLetterIndex(note.spelling.letter);
}

function spelledLetterIndex(letter: string): number {
  return indexes(letter, "CDEFGAB")[0] ?? 0;
}

/**
 * The notes more than a fifth from the hand's previous notes.
 * When the previous step has a chord, the distance is to its nearest note.
 */
export function leaps(steps: readonly Step[]): NoteRef[] {
  return Detect.byHand((hand, handSteps) => {
    const struckSteps = Detect.inHandSteps(hand, handSteps);
    return map2(leapRefs, struckSteps, struckSteps.slice(1)).flat();
  }, steps);
}

/** The notes struck at a step more than a fifth from every note the same hand struck at the step before. */
export function leapRefs(
  [, previous]: readonly [Step, readonly Note[]],
  [step, notes]: readonly [Step, readonly Note[]],
): NoteRef[] {
  return notes
    .filter((note) =>
      previous.every((before) => Math.abs(note.midi - before.midi) > fifth),
    )
    .map((note) => ({ stepIndex: step.index, midi: note.midi }));
}

/** For each hand whose notes span more than a fifth, the notes outside the fifth above its lowest note in its first measure. */
export function outsideFiveFingerPosition(steps: readonly Step[]): NoteRef[] {
  return Detect.byHand((hand, handSteps) => {
    const struck = Detect.struck(handSteps).filter(
      (each) => each.note.hand === hand,
    );
    if (span(struck.map((each) => each.note.midi)) <= fifth) return [];
    const bottom = positionBottom(struck);
    return Detect.refsOf(struck.filter((each) => isOutside(bottom, each)));
  }, steps);
}

function positionBottom(struck: readonly Struck[]): number {
  const first = struck[0];
  if (first === undefined) return 0;
  const midis = struck
    .filter((each) => each.step.measureIndex === first.step.measureIndex)
    .map((each) => each.note.midi);
  return minimum(midis) ?? first.note.midi;
}

function isOutside(bottom: number, each: Struck): boolean {
  return each.note.midi < bottom || each.note.midi > bottom + fifth;
}

function span(midis: readonly number[]): number {
  const highest = maximum(midis);
  const lowest = minimum(midis);
  return highest === undefined || lowest === undefined ? 0 : highest - lowest;
}
