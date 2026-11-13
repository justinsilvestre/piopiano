/**
 * Tells a hand's part that carries a melody from one that accompanies it,
 * so that a hand read alone is the tune and not a bass line or a broken chord.
 */
import { filterMap, groupWhile, map2, maximum, minimum } from "#core/list.ts";
import type { Hand } from "#state/score/hand.ts";
import type { Note, Step } from "#state/score/step.ts";

/** The measurements of a hand's part that tell a melody from an accompaniment. */
export type Part = Readonly<{
  stepwiseShare: number;
  notesPerMeasure: number;
}>;

/**
 * The hand that carries the melody of a passage both hands play, given the measurements of the right hand and then of the left.
 * The right hand carries it unless it plays an accompanying figure, such as a broken chord, while the left hand moves mostly by step.
 * A tune that leaps often, as many folk tunes do, therefore still counts as the right hand's melody.
 */
export function melodyHand(right: Part, left: Part): Hand {
  return isAccompanyingFigure(right) &&
    left.stepwiseShare >= leastStepwiseShareInMelody
    ? "LeftHand"
    : "RightHand";
}

/**
 * The hands that may each be read alone: the hand carrying the melody, and also the left hand when it plays a tune of its own
 * under a right-hand melody that keeps moving, as in a canon or a tune passed between the hands.
 */
export function handsToReadAlone(right: Part, left: Part): Hand[] {
  if (melodyHand(right, left) === "LeftHand") return ["LeftHand"];
  return isMovingMelody(right) &&
    left.stepwiseShare >= leastStepwiseShareInSecondTune
    ? ["RightHand", "LeftHand"]
    : ["RightHand"];
}

function isAccompanyingFigure(hand: Part): boolean {
  return (
    hand.stepwiseShare < mostStepwiseShareInFigure &&
    hand.notesPerMeasure >= fewestNotesPerMeasureInPart
  );
}

function isMovingMelody(hand: Part): boolean {
  return (
    hand.stepwiseShare >= leastStepwiseShareInMelody &&
    hand.notesPerMeasure >= fewestNotesPerMeasureInPart
  );
}

/** A melody moves by step at least this often. Bass lines, broken chords, and figures around a held pedal note mostly leap. */
const leastStepwiseShareInMelody = 0.5;

/** A left-hand tune read alone beside a right-hand melody moves by step at least this often, so that a bass line that walks now and then is not taken for one. */
const leastStepwiseShareInSecondTune = 0.7;

/** An accompanying figure in the right hand, such as a broken chord, moves by step less often than this. */
const mostStepwiseShareInFigure = 0.2;

/**
 * A hand that plays fewer notes a measure than this mostly holds or rests, as one voice of a fugue does while another enters,
 * so it is neither an accompanying figure nor a moving melody.
 */
const fewestNotesPerMeasureInPart = 2;

/** The share of the moves to a new pitch, along the highest notes of the right hand or the lowest of the left, that go up or down by a whole or half step. */
export function stepwiseShare(hand: Hand, steps: readonly Step[]): number {
  const moves = pairwiseDifferences(
    groupWhile(
      (a, b) => a === b,
      filterMap((step) => outerMidi(hand, step), steps),
    ).map(([first]) => first),
  );
  if (moves.length === 0) return 0;
  return moves.filter((move) => Math.abs(move) <= 2).length / moves.length;
}

/**
 * The most measures that play the same figure, its rhythm and the direction and size of each move counting, wherever it starts.
 * Moves are sized as a repeat, a step, a third, or larger, so that a figure moved to another degree of the scale still counts as the same.
 * Measures in which the hand strikes nothing are left out.
 */
export function commonestFigure(hand: Hand, steps: readonly Step[]): number {
  const counts = new Map<string, number>();
  for (const [first, rest] of groupWhile(
    (a, b) => a.measureIndex === b.measureIndex,
    steps,
  )) {
    const figure = figureOf(hand, [first, ...rest]);
    if (figure.length === 0) continue;
    const key = figure.map((each) => each.join(",")).join(";");
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return maximum([...counts.values()]) ?? 0;
}

/** The figure a hand plays in a measure: for each strike, where it falls in the measure, its shortest note, and the size and direction of the move to it. */
export function figureOf(
  hand: Hand,
  steps: readonly Step[],
): (readonly [number, number, number])[] {
  const struckSteps = steps.filter((step) => struck(hand, step).length > 0);
  const sizes = [
    0,
    ...pairwiseDifferences(
      filterMap((step) => outerMidi(hand, step), struckSteps),
    ).map(sizeOf),
  ];
  return map2(
    (step, size) =>
      [
        ticks(step.timestamp - step.measureStart),
        ticks(shortestOf(hand, step)),
        size,
      ] as const,
    struckSteps,
    sizes,
  );
}

function sizeOf(move: number): number {
  const size = sizeOfDistance(Math.abs(move));
  return move < 0 ? -size : size;
}

function sizeOfDistance(distance: number): number {
  if (distance === 0) return 0;
  if (distance <= 2) return 1;
  if (distance <= 4) return 2;
  return 3;
}

function shortestOf(hand: Hand, step: Step): number {
  return (
    minimum(struck(hand, step).map((note) => note.durationWholeNotes)) ?? 0
  );
}

/** The note of a step that carries a hand's line: its highest struck note for the right hand, and its lowest for the left. */
export function outerMidi(hand: Hand, step: Step): number | undefined {
  const midis = struck(hand, step).map((note) => note.midi);
  return hand === "RightHand" ? maximum(midis) : minimum(midis);
}

function struck(hand: Hand, step: Step): Note[] {
  return step.notes.filter(
    (note) => note.hand === hand && !note.tiedFromPrevious,
  );
}

function pairwiseDifferences(values: readonly number[]): number[] {
  return map2((later, earlier) => later - earlier, values.slice(1), values);
}

function ticks(wholeNotes: number): number {
  return Math.round(wholeNotes * 192);
}
