/**
 * An octave shift of one hand: every note of the hand moved up or down by an octave, to bring it off leger lines.
 */
import { maximum, minimum, minimumBy } from "#core/list.ts";
import type { Hand } from "#state/score/hand.ts";
import type { Clef } from "#state/score/notation.ts";
import type { Step } from "#state/score/step.ts";
import * as Detect from "#state/sightReading/detect.ts";
import * as DetectPitch from "#state/sightReading/detectPitch.ts";
import * as Level from "#state/sightReading/level.ts";

/**
 * Where each hand's notes lie on the staves, as choosing a move needs to know. Placements of neighbouring stretches of music combine into the placement of both.
 */
export type Placement = Readonly<{
  right: HandPlacement;
  left: HandPlacement;
}>;

/**
 * `range` covers the hand's notes. `isMovable` tells that its staff stays in its usual clef and that no octave sign moves its notes.
 * `legerLines` are the most leger lines of its struck notes, and `legerLinesDown` and `legerLinesUp` the same once the hand is moved down or up an octave.
 */
export type HandPlacement = Readonly<{
  range: readonly [number, number] | undefined;
  isMovable: boolean;
  legerLines: number;
  legerLinesDown: number;
  legerLinesUp: number;
}>;

export function placementOf(given: readonly Step[]): Placement {
  return {
    right: handPlacementOf("RightHand", given),
    left: handPlacementOf("LeftHand", given),
  };
}

function handPlacementOf(hand: Hand, given: readonly Step[]): HandPlacement {
  const midis = given.flatMap((step) =>
    step.notes.filter((note) => note.hand === hand).map((note) => note.midi),
  );
  const struck = Detect.struck(given).filter((each) => each.note.hand === hand);
  const mostMoved = (octaves: number) => {
    let most = 0;
    for (const each of struck)
      most = Math.max(DetectPitch.legerLinesMoved(octaves, each), most);
    return most;
  };
  const low = minimum(midis);
  const high = maximum(midis);
  return {
    range: low !== undefined && high !== undefined ? [low, high] : undefined,
    isMovable: given.every((step) => isUsualAndUnshifted(hand, step)),
    legerLines: mostMoved(0),
    legerLinesDown: mostMoved(-1),
    legerLinesUp: mostMoved(1),
  };
}

/**
 * The placement of the music that the given placements cover together.
 */
export function combine(placements: readonly Placement[]): Placement {
  let right = unplaced;
  let left = unplaced;
  for (const placement of placements) {
    right = combineHand(placement.right, right);
    left = combineHand(placement.left, left);
  }
  return { right, left };
}

const unplaced: HandPlacement = {
  range: undefined,
  isMovable: true,
  legerLines: 0,
  legerLinesDown: 0,
  legerLinesUp: 0,
};

function combineHand(next: HandPlacement, total: HandPlacement): HandPlacement {
  return {
    range: combineRanges(next.range, total.range),
    isMovable: next.isMovable && total.isMovable,
    legerLines: Math.max(next.legerLines, total.legerLines),
    legerLinesDown: Math.max(next.legerLinesDown, total.legerLinesDown),
    legerLinesUp: Math.max(next.legerLinesUp, total.legerLinesUp),
  };
}

function combineRanges(
  a: readonly [number, number] | undefined,
  b: readonly [number, number] | undefined,
): readonly [number, number] | undefined {
  if (a !== undefined && b !== undefined)
    return [Math.min(a[0], b[0]), Math.max(a[1], b[1])];
  return a === undefined ? b : a;
}

/**
 * The hand to move and the octaves to move it by, up when positive, when moving one hand by an octave brings it within the leger lines of one of the first levels that it is now beyond.
 * The hand must be written in its usual clef and under no octave sign, and once moved it must still keep wholly above or below the other hand.
 * Of the moves that qualify, the one leaving the fewest leger lines is chosen, the right hand first.
 */
export function choose(
  placement: Placement,
): readonly [Hand, number] | undefined {
  const moves = (["RightHand", "LeftHand"] as const).flatMap((hand) =>
    movesFor(placement, hand),
  );
  return minimumBy((move) => move[1], moves)?.[0];
}

/**
 * The qualifying moves of a hand, down and then up, each with the leger lines it leaves.
 */
function movesFor(
  placement: Placement,
  hand: Hand,
): (readonly [readonly [Hand, number], number])[] {
  const own = handOf(hand, placement);
  if (
    own.range === undefined ||
    !own.isMovable ||
    !isBeyondSomeLevel(own.legerLines)
  )
    return [];
  return [
    [-1, own.legerLinesDown],
    [1, own.legerLinesUp],
  ]
    .filter(
      ([octaves, after]) =>
        helps(own.legerLines, after as number) &&
        keepsApart(moved(hand, octaves as number, placement)),
    )
    .map(([octaves, after]) => [
      [hand, octaves as number] as const,
      after as number,
    ]);
}

function handOf(hand: Hand, placement: Placement): HandPlacement {
  return hand === "RightHand" ? placement.right : placement.left;
}

/**
 * The placement once a hand's range is moved by the given octaves; only the ranges are kept up to date.
 */
function moved(hand: Hand, octaves: number, placement: Placement): Placement {
  const shift = (own: HandPlacement): HandPlacement => ({
    ...own,
    range:
      own.range === undefined
        ? undefined
        : [own.range[0] + 12 * octaves, own.range[1] + 12 * octaves],
  });
  return hand === "RightHand"
    ? { ...placement, right: shift(placement.right) }
    : { ...placement, left: shift(placement.left) };
}

/**
 * Whether a hand's leger lines are beyond the limit of one of the first levels, so that a move could help.
 */
function isBeyondSomeLevel(before: number): boolean {
  return firstLevels.some(
    (level) => before > Level.bounds(level).maxLegerLines,
  );
}

/**
 * The steps with one hand's notes moved by the given number of octaves.
 */
export function steps(
  hand: Hand,
  octaves: number,
  given: readonly Step[],
): Step[] {
  return given.map((step) => ({
    ...step,
    notes: step.notes.map((note) =>
      note.hand === hand ? { ...note, midi: note.midi + 12 * octaves } : note,
    ),
  }));
}

/**
 * The levels whose leger-line limits an octave shift may bring a hand within.
 */
const firstLevels = [1, 2, 3];

function helps(before: number, after: number): boolean {
  return firstLevels.some(
    (level) =>
      before > Level.bounds(level).maxLegerLines &&
      after <= Level.bounds(level).maxLegerLines,
  );
}

function isUsualAndUnshifted(hand: Hand, step: Step): boolean {
  const clef = hand === "RightHand" ? step.clefs.upper : step.clefs.lower;
  return (
    clef === usualClef(hand) &&
    step.notes.every((note) => note.hand !== hand || note.octaveShift === 0)
  );
}

function usualClef(hand: Hand): Clef {
  return hand === "RightHand" ? "Treble" : "Bass";
}

/**
 * Whether every note of the right hand is above every note of the left hand, or only one hand plays.
 */
function keepsApart(placement: Placement): boolean {
  const right = placement.right.range;
  const left = placement.left.range;
  return right !== undefined && left !== undefined ? right[0] > left[1] : true;
}
