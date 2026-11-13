/**
 * The finger that plays each note of a scale or arpeggio, and which of them the score prints.
 * Fingers are numbered from 1 for the thumb to 5 for the little finger. Scales in thirds, scales in sixths, and whole-tone scales have no fingering.
 */
import { compare, sort } from "#core/compare.ts";
import {
  elemIndex,
  elemIndices,
  map2,
  maximum,
  member,
  minimum,
  unique,
} from "#core/list.ts";
import * as Rules from "#state/scales/fingeringRules.ts";
import type { Item, Shape } from "#state/scales/item.ts";
import type { Direction } from "#state/scales/pitch.ts";
import * as Pitch from "#state/scales/pitch.ts";
import type { Hand } from "#state/score/hand.ts";

export type Steps<A> = Readonly<{
  right: readonly (readonly A[])[];
  left: readonly (readonly A[])[];
}>;

/** Each hand's fingers, step by step, in the shape of its steps. A note without a fingering has `undefined`. */
export function fingers(
  item: Item,
  steps: Steps<Pitch.Pitch>,
): Steps<number | undefined> {
  return {
    right: forHand(item, "RightHand", steps.right),
    left: forHand(item, "LeftHand", steps.left),
  };
}

/**
 * Keeps only the fingers a score prints: those of the first and last notes, of each note where the line turns,
 * and of the two notes on either side of each place where a finger passes under or over another.
 */
export function printed(
  steps: readonly (readonly Pitch.Pitch[])[],
  fingered: readonly (readonly (number | undefined)[])[],
): readonly (readonly (number | undefined)[])[] {
  const notes = singleNotes(steps);
  const line = allKnown(fingered.map((step) => step[0]));
  if (notes === undefined || line === undefined) return fingered;
  const keys = notes.map(Pitch.midi);
  return line.map((finger, index) => [
    keepIf(isPrinted(keys, line, index), finger),
  ]);
}

function forHand(
  item: Item,
  hand: Hand,
  steps: readonly (readonly Pitch.Pitch[])[],
): (readonly (number | undefined)[])[] {
  const notes = singleNotes(steps);
  const fingerOf = Rules.fingerOf(item, hand);
  if (notes === undefined || fingerOf === undefined)
    return steps.map((step) => step.map(() => undefined));
  if (item.range.kind === "Fifth")
    return fiveFinger(hand, notes).map((finger) => [finger]);
  const line = map2(fingerOf, directions(notes), notes);
  const fixed = fixChromaticInnerEnd(
    item.shape,
    hand,
    notes,
    fixOuterEnd(item.shape, hand, notes, line),
  );
  return dropDominantResolution(
    item.shape,
    fixed.map((finger) => [finger]),
  );
}

/**
 * A five-finger position puts one finger on each key from the lowest note up: the thumb first in the right hand and the little finger first in the left.
 * An arpeggio within it takes every other finger.
 */
function fiveFinger(hand: Hand, notes: readonly Pitch.Pitch[]): number[] {
  const keys = sort(unique(notes.map(Pitch.midi)));
  const spacing = keys.length <= 3 ? 2 : 1;
  const rank = (pitch: Pitch.Pitch): number =>
    elemIndex(Pitch.midi(pitch), keys) ?? 0;
  return notes.map((pitch) => fingerAt(hand, spacing, rank(pitch)));
}

function fingerAt(hand: Hand, spacing: number, rank: number): number {
  return hand === "RightHand" ? 1 + spacing * rank : 5 - spacing * rank;
}

/** The direction the line moves in as it leaves each note; the last note keeps the direction it arrived in. */
function directions(notes: readonly Pitch.Pitch[]): Direction[] {
  const keys = notes.map(Pitch.midi);
  const leaving = map2(
    (from, to) => directionBetween(from, to),
    keys,
    keys.slice(1),
  );
  const last = leaving[leaving.length - 1];
  return last === undefined ? [...leaving, "Up"] : [...leaving, last];
}

function directionBetween(from: number, to: number): Direction {
  return to >= from ? "Up" : "Down";
}

/**
 * The note farthest from the body, the right hand's highest and the left hand's lowest, is not played with the thumb:
 * in an arpeggio the little finger takes it, and in a scale the finger after its neighbor's.
 */
function fixOuterEnd(
  shape: Shape,
  hand: Hand,
  notes: readonly Pitch.Pitch[],
  line: readonly number[],
): number[] {
  const outer = extremeIndices(outerExtreme(hand), notes);
  const neighborOf = (index: number): number =>
    line[index - 1] ?? line[index + 1] ?? 4;
  return line.map((finger, index) => {
    if (finger === 1 && member(index, outer))
      return isChordShape(shape) ? 5 : Math.min(5, neighborOf(index) + 1);
    return finger;
  });
}

/** A chromatic scale starts and ends on its note nearest the body with the thumb, where its rule would give the second finger. */
function fixChromaticInnerEnd(
  shape: Shape,
  hand: Hand,
  notes: readonly Pitch.Pitch[],
  line: readonly number[],
): number[] {
  if (shape.kind !== "Chromatic") return [...line];
  const inner = extremeIndices(innerExtreme(hand), notes);
  return line.map((finger, index) =>
    finger === 2 && member(index, inner) ? 1 : finger,
  );
}

/** The key note a dominant seventh resolves to is not in the source's fingering, so it gets none. */
function dropDominantResolution(
  shape: Shape,
  line: readonly (readonly (number | undefined)[])[],
): (readonly (number | undefined)[])[] {
  if (shape.kind === "DominantSeventh")
    return [...line.slice(0, Math.max(0, line.length - 1)), [undefined]];
  return [...line];
}

function isChordShape(shape: Shape): boolean {
  return (
    shape.kind === "Arpeggio" ||
    shape.kind === "DominantSeventh" ||
    shape.kind === "DiminishedSeventh"
  );
}

function outerExtreme(
  hand: Hand,
): (keys: readonly number[]) => number | undefined {
  return hand === "RightHand" ? maximum : minimum;
}

function innerExtreme(
  hand: Hand,
): (keys: readonly number[]) => number | undefined {
  return hand === "RightHand" ? minimum : maximum;
}

function extremeIndices(
  extreme: (keys: readonly number[]) => number | undefined,
  notes: readonly Pitch.Pitch[],
): number[] {
  const keys = notes.map(Pitch.midi);
  const key = extreme(keys);
  return key === undefined ? [] : elemIndices(key, keys);
}

function singleNotes(
  steps: readonly (readonly Pitch.Pitch[])[],
): Pitch.Pitch[] | undefined {
  const notes: Pitch.Pitch[] = [];
  for (const step of steps) {
    const note = step[0];
    if (step.length !== 1 || note === undefined) return undefined;
    notes.push(note);
  }
  return notes;
}

function allKnown(line: readonly (number | undefined)[]): number[] | undefined {
  const known: number[] = [];
  for (const finger of line) {
    if (finger === undefined) return undefined;
    known.push(finger);
  }
  return known;
}

function isPrinted(
  keys: readonly number[],
  line: readonly number[],
  index: number,
): boolean {
  const isCrossing = (offset: number): boolean => {
    const finger = line[index];
    const neighbor = line[index + offset];
    return (
      finger !== undefined &&
      neighbor !== undefined &&
      Math.abs(finger - neighbor) !== 1
    );
  };
  const before = keys[index - 1];
  const key = keys[index];
  const after = keys[index + 1];
  const isTurn =
    before !== undefined &&
    key !== undefined &&
    after !== undefined &&
    compare(key, before) === compare(key, after);
  return (
    index === 0 ||
    index === line.length - 1 ||
    isTurn ||
    isCrossing(-1) ||
    isCrossing(1)
  );
}

function keepIf(condition: boolean, finger: number): number | undefined {
  return condition ? finger : undefined;
}
