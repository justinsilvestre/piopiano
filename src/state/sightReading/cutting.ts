/** Cuts a piece into candidate excerpts for sight-reading: runs of whole measures that begin where a phrase can begin and end where a phrase can end. */
import { modBy, range } from "#core/basics.ts";
import { sort } from "#core/compare.ts";
import { equals } from "#core/equals.ts";
import { groupWhile, maximum, sum, unique } from "#core/list.ts";
import type { Hand } from "#state/score/hand.ts";
import * as Measure from "#state/score/measure.ts";
import type { Step } from "#state/score/step.ts";

/**
 * Where a candidate lies in the score and how it is cut. `first` and `last` are the positions of its first and last measures, from 0, inclusive.
 * `hasPickup` says that it begins with the piece's pickup measure, which does not count towards its length.
 * `strength`, from 0 to 1, is how strongly its last measure closes a phrase, before its notes are looked at,
 * `crossesSection` tells that it carries on past a double bar or repeat sign into another section,
 * and `fullMeasures` is its length in measures of its time signature.
 */
export type Frame = Readonly<{
  first: number;
  last: number;
  hasPickup: boolean;
  strength: number;
  crossesSection: boolean;
  fullMeasures: number;
}>;

/** A piece made ready to be cut into candidate excerpts of the given lengths, so that the candidates can be listed a few at a time. */
export type Cutting = Readonly<{
  piece: Piece;
  lengths: readonly number[];
}>;

/** A written measure with the steps of its first performance. */
type Written = Readonly<{
  measure: Measure.Measure;
  steps: readonly Step[];
}>;

type Piece = Readonly<{
  measures: readonly Written[];
  firstFull: number;
}>;

/** A note at least this long, in whole notes, closes a phrase. */
const longNote = 0.5;

const gridSize = 4;

export function prepare(
  lengths: readonly number[],
  measures: readonly Measure.Measure[],
  steps: readonly Step[],
): Cutting {
  return {
    piece: pieceOf(measures, firstPerformances(steps)),
    lengths: sort(unique(lengths)),
  };
}

/** The steps of the first performance of each measure, by its position in the score. */
export function measureSteps(cutting: Cutting): (readonly Step[])[] {
  return cutting.piece.measures.map((written) => written.steps);
}

/** The positions of the measures at which candidates may begin, in order. */
export function starts(cutting: Cutting): number[] {
  const { piece } = cutting;
  return range(piece.firstFull, piece.measures.length - 1).filter((position) =>
    isStart(piece, position),
  );
}

/** The candidates that begin at the measure in the given position, by length. */
export function framesAt(cutting: Cutting, start: number): Frame[] {
  const frames: Frame[] = [];
  for (const length of cutting.lengths) {
    const frame = frameAt(cutting.piece, start, length);
    if (frame !== undefined) frames.push(frame);
  }
  return frames;
}

function pieceOf(
  measures: readonly Measure.Measure[],
  byMeasure: ReadonlyMap<number, readonly Step[]>,
): Piece {
  const firstFull = measures.findIndex((measure) => !Measure.isPickup(measure));
  return {
    measures: measures.map((measure) => ({
      measure,
      steps: byMeasure.get(measure.index) ?? [],
    })),
    firstFull: firstFull === -1 ? 0 : firstFull,
  };
}

/** The steps of each written measure, taken from the first time it is played, since repeats play some measures more than once. */
function firstPerformances(
  steps: readonly Step[],
): ReadonlyMap<number, readonly Step[]> {
  const byMeasure = new Map<number, readonly Step[]>();
  for (const [first, rest] of groupWhile(
    (a, b) => a.measureIndex === b.measureIndex,
    steps,
  ))
    if (!byMeasure.has(first.measureIndex))
      byMeasure.set(first.measureIndex, [first, ...rest]);
  return byMeasure;
}

function isStart(piece: Piece, position: number): boolean {
  const previous = piece.measures[position - 1];
  const current = piece.measures[position];
  if (previous === undefined || current === undefined) return true;
  return (
    position === piece.firstFull ||
    isSectionBoundary(previous, current) ||
    endsLong(previous) ||
    changesSignature(previous, current) ||
    isOnGrid(piece, position)
  );
}

function frameAt(
  piece: Piece,
  start: number,
  length: number,
): Frame | undefined {
  const last = start + length - 1;
  const hasPickup = start === piece.firstFull && start > 0;
  const first = hasPickup ? 0 : start;
  const covered = piece.measures.slice(first, last + 1);
  if (length < 1 || last >= piece.measures.length || !isPlayable(covered))
    return undefined;
  const strength = endStrength(piece, last);
  if (strength === undefined) return undefined;
  return {
    first,
    last,
    hasPickup,
    strength,
    crossesSection: crossesSection(piece, start, last),
    fullMeasures: fullMeasures(covered),
  };
}

/**
 * Whether every measure has notes and the time and key signatures stay the same throughout.
 * A change of key would make a transposed excerpt's later key signatures wrong.
 */
function isPlayable(covered: readonly Written[]): boolean {
  return (
    covered.every(hasNotes) &&
    isAllSame(
      Measure.isSameTimeSignature,
      covered.map((written) => written.measure.timeSignature),
    ) &&
    isAllSame(
      (a, b) => a === b,
      covered.map((written) => written.measure.keySignature.fifths),
    )
  );
}

/** Whether a list has at least one item and every item is the same as the first, by the given test. */
function isAllSame<T>(
  isSame: (a: T, b: T) => boolean,
  items: readonly T[],
): boolean {
  const [first, ...rest] = items;
  if (items.length === 0) return false;
  return rest.every((item) => isSame(first as T, item));
}

/**
 * Whether a double bar or repeat sign falls between two of the measures from the given start to the last, so that the run would carry on into another section.
 * A pickup measure before the start is left out, since a repeat sign often follows it.
 */
function crossesSection(piece: Piece, start: number, last: number): boolean {
  return range(start, last - 1).some((position) => {
    const previous = piece.measures[position];
    const next = piece.measures[position + 1];
    return previous !== undefined && next !== undefined
      ? isSectionBoundary(previous, next)
      : false;
  });
}

/** How strongly the measure at a position closes a phrase, from the strongest reason that applies, or nothing when none does. */
function endStrength(piece: Piece, position: number): number | undefined {
  const current = piece.measures[position];
  const next = piece.measures[position + 1];
  if (current === undefined) return undefined;
  if (next === undefined) return 0.6;
  const reasons = [
    [current.measure.barline === "Final", 0.6],
    [isSectionBoundary(current, next), 0.5],
    [endsLong(current), 0.4],
    [changesSignature(current, next), 0.3],
    [isOnGrid(piece, position + 1), 0.1],
  ] as const;
  return maximum(
    reasons.filter(([applies]) => applies).map(([, strength]) => strength),
  );
}

function fullMeasures(covered: readonly Written[]): number {
  return Math.max(
    sum(
      covered.map(
        (written) =>
          written.measure.length / Measure.nominalLength(written.measure),
      ),
    ),
    1.0e-6,
  );
}

function isSectionBoundary(previous: Written, next: Written): boolean {
  return (
    previous.measure.barline !== "Single" ||
    previous.measure.endsRepeat ||
    next.measure.startsRepeat
  );
}

function changesSignature(previous: Written, next: Written): boolean {
  return (
    !equals(previous.measure.keySignature, next.measure.keySignature) ||
    !equals(previous.measure.timeSignature, next.measure.timeSignature)
  );
}

function isOnGrid(piece: Piece, position: number): boolean {
  return modBy(gridSize, position - piece.firstFull) === 0;
}

function hasNotes(written: Written): boolean {
  return written.steps.some((step) => step.notes.length > 0);
}

/** Whether both hands end the measure with a rest or with a note of at least a half note's length. */
function endsLong(written: Written): boolean {
  return (
    handEndsLong("RightHand", written) && handEndsLong("LeftHand", written)
  );
}

function handEndsLong(hand: Hand, written: Written): boolean {
  const endings = written.steps.flatMap((step) =>
    step.notes
      .filter((note) => note.hand === hand)
      .map(
        (note) =>
          [
            step.timestamp - step.measureStart + note.durationWholeNotes,
            note.durationWholeNotes,
          ] as const,
      ),
  );
  const latest = maximum(endings.map(([ending]) => ending));
  if (latest === undefined) return true;
  const measureEnd = written.measure.length - 1.0e-6;
  return (
    latest < measureEnd ||
    endings.some(
      ([ending, duration]) =>
        ending >= measureEnd && duration >= longNote - 1.0e-6,
    )
  );
}
