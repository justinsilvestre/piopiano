/**
 * Measures how a hand's part of an excerpt starts, ends, and fills its length,
 * so that a scrap that rests on its downbeats, a part made mostly of rests, or one that stops on a note leading elsewhere can be told apart from a phrase.
 */
import { clamp, modBy } from "#core/basics.ts";
import { findMap, last as lastOf, minimum } from "#core/list.ts";
import type { Hand } from "#state/score/hand.ts";
import * as Key from "#state/score/key.ts";
import type { Mode } from "#state/score/keySignature.ts";
import type { Note, Step } from "#state/score/step.ts";

/**
 * The key an excerpt's notes are judged against: the pitch class of its tonic, from 0 for C, and its mode when the mode is known.
 */
export type Tonality = Readonly<{
  tonic: number;
  mode: Mode | undefined;
}>;

/**
 * The key worked out from the notes, or, when none stands out, the major key of the key signature with its mode left open.
 */
export function tonalityOf(key: Key.Key | undefined, fifths: number): Tonality {
  return key === undefined
    ? { tonic: modBy(12, 7 * fifths), mode: undefined }
    : { tonic: Key.pitchClassOf(key.tonic), mode: key.mode };
}

/**
 * The share of the steps' length, from the start of their first measure to the end of their last, in which the hand sounds nothing.
 */
export function restShare(hand: Hand, steps: readonly Step[]): number {
  const first = steps[0];
  const last = lastOf(steps);
  if (first === undefined || last === undefined) return 0;
  return restShareWith(first, last, soundingLength(hand, steps));
}

/**
 * The share of the length from the start of the first step's measure to the end of the last step's measure in which the hand sounds nothing,
 * given how long it sounds.
 */
export function restShareWith(
  first: Step,
  last: Step,
  sounding: number,
): number {
  const length = last.measureStart + nominalLength(last) - first.measureStart;
  return length <= 0 ? 0 : clamp(0, 1, 1 - sounding / length);
}

function nominalLength(step: Step): number {
  return step.timeSignature.beats / step.timeSignature.beatType;
}

/**
 * How long the hand sounds at least one note, counting overlapping notes once. The steps are in time order.
 */
function soundingLength(hand: Hand, steps: readonly Step[]): number {
  let sounding: readonly [number, number] = [0, -1];
  for (const step of steps)
    for (const note of notesOf(hand, step))
      sounding = addSounding(
        [step.timestamp, step.timestamp + note.durationWholeNotes],
        sounding,
      );
  return sounding[0];
}

/**
 * Adds a note, as the times it starts and ends, to how long the hand has sounded so far and how far its sound has reached.
 */
export function addSounding(
  [noteStart, end]: readonly [number, number],
  [total, reached]: readonly [number, number],
): readonly [number, number] {
  const start = Math.max(noteStart, reached);
  return end > start ? [total + end - start, end] : [total, reached];
}

/**
 * How many full measures the hand sounds nothing on the downbeat of, neither striking a note there nor holding one over it.
 * A pickup measure at the start, when the steps begin with one, is left out. The steps are in time order.
 */
export function silentDownbeats(
  hasPickup: boolean,
  hand: Hand,
  steps: readonly Step[],
): number {
  let tally: DownbeatTally = {
    measureStart: undefined,
    measures: 0,
    heldUntil: -1,
    silent: [],
  };
  for (const step of steps) tally = tallyDownbeat(hand, step, tally);
  return tally.silent.filter((measure) => measure > 1 || !hasPickup).length;
}

/**
 * `measures` counts the measures met so far, and `silent` lists those, counted from 1, whose downbeat the hand leaves silent.
 */
type DownbeatTally = Readonly<{
  measureStart: number | undefined;
  measures: number;
  heldUntil: number;
  silent: readonly number[];
}>;

function tallyDownbeat(
  hand: Hand,
  step: Step,
  tally: DownbeatTally,
): DownbeatTally {
  const notes = notesOf(hand, step);
  const isNewMeasure =
    tally.measureStart === undefined ||
    tally.measureStart !== step.measureStart;
  const measures = tally.measures + boolToInt(isNewMeasure);
  const isSounding =
    tally.heldUntil > step.measureStart + tolerance ||
    (Math.abs(step.timestamp - step.measureStart) < tolerance &&
      notes.length > 0);
  return {
    measureStart: step.measureStart,
    measures,
    heldUntil: Math.max(
      tally.heldUntil,
      notes.reduce(
        (latest, note) =>
          Math.max(latest, step.timestamp + note.durationWholeNotes),
        -1,
      ),
    ),
    silent:
      isNewMeasure && !isSounding ? [measures, ...tally.silent] : tally.silent,
  };
}

/**
 * Whether the last notes the hand strikes include one from outside the key.
 * A mode with a minor third is read as minor, and any other as major.
 * In a minor key the raised sixth and seventh belong to the key; when the mode is open, so does the raised seventh of the relative minor.
 */
export function endsOnChromatic(
  tonality: Tonality,
  hand: Hand,
  steps: readonly Step[],
): boolean {
  return endsOnChromaticAt(tonality, lastStruck(hand, steps));
}

/**
 * Whether the given last notes struck include one from outside the key.
 */
export function endsOnChromaticAt(
  tonality: Tonality,
  midis: readonly number[],
): boolean {
  return midis.some(
    (midi) => !scaleOf(tonality.mode).includes(degreeOf(tonality, midi)),
  );
}

/**
 * Whether the lowest of the last notes the hand strikes is the key's leading note, the note a half step below the tonic, which asks to go on.
 */
export function endsOnLeadingNote(
  tonality: Tonality,
  hand: Hand,
  steps: readonly Step[],
): boolean {
  return endsOnLeadingNoteAt(tonality, lastStruck(hand, steps));
}

/**
 * Whether the lowest of the given last notes struck is the key's leading note.
 */
export function endsOnLeadingNoteAt(
  tonality: Tonality,
  midis: readonly number[],
): boolean {
  const lowest = minimum(midis);
  return (
    lowest !== undefined &&
    leadingNotesOf(tonality.mode).includes(degreeOf(tonality, lowest))
  );
}

/**
 * Semitones above the tonic, within an octave.
 */
function degreeOf(tonality: Tonality, midi: number): number {
  return modBy(12, midi - tonality.tonic);
}

function scaleOf(mode: Mode | undefined): number[] {
  if (mode === undefined) return [0, 2, 4, 5, 7, 8, 9, 11];
  return minorModes.includes(mode)
    ? [0, 2, 3, 5, 7, 8, 9, 10, 11]
    : [0, 2, 4, 5, 7, 9, 11];
}

const minorModes: readonly Mode[] = ["Minor", "Aeolian", "Dorian", "Phrygian"];

/**
 * The leading note, and when the mode is open, also that of the relative minor.
 */
function leadingNotesOf(mode: Mode | undefined): number[] {
  return mode === undefined ? [11, 8] : [11];
}

function lastStruck(hand: Hand, steps: readonly Step[]): readonly number[] {
  return (
    findMap(
      (step) =>
        nonEmpty(
          notesOf(hand, step)
            .filter((note) => !note.tiedFromPrevious)
            .map((note) => note.midi),
        ),
      [...steps].reverse(),
    ) ?? []
  );
}

function nonEmpty<A>(items: readonly A[]): readonly A[] | undefined {
  return items.length === 0 ? undefined : items;
}

function notesOf(hand: Hand, step: Step): Note[] {
  return step.notes.filter((note) => note.hand === hand);
}

function boolToInt(flag: boolean): number {
  return flag ? 1 : 0;
}

const tolerance = 1.0e-6;
