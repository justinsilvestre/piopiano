/** The notes of a scale or arpeggio, spelled as they are written, up through its range and back down. */
import { equals } from "#core/equals.ts";
import type { Item, Range, Shape } from "#state/scales/item.ts";
import * as Ladder from "#state/scales/ladder.ts";
import type { Direction, Pitch as WrittenPitch } from "#state/scales/pitch.ts";
import * as PitchMath from "#state/scales/pitch.ts";
import type { Spelling } from "#state/score/key.ts";

/** A written note: its spelling and its octave, numbered so that middle C is in octave 4. */
export type Pitch = WrittenPitch;

/**
 * Each hand's steps in order, each step the notes struck together: one note, or two in a scale in thirds or sixths.
 * A hand that does not play has no steps.
 */
export function steps(item: Item): Readonly<{
  right: readonly (readonly Pitch[])[];
  left: readonly (readonly Pitch[])[];
}> {
  const lowest = registers(item.range);
  const hands = item.hands;
  switch (hands.kind) {
    case "OneHand":
      return hands.value === "RightHand"
        ? { right: line(item, item.start, "Up", lowest.right), left: [] }
        : { right: [], left: line(item, item.start, "Up", lowest.left) };
    case "Together":
      return hands.motion === "Similar"
        ? together(
            line(item, hands.left, "Up", lowest.left),
            (gap) => line(item, hands.right, "Up", gap),
            1,
          )
        : together(
            line(item, hands.left, "Down", lowest.contrary),
            (gap) => line(item, hands.right, "Up", gap),
            0,
          );
  }
}

/**
 * The lowest MIDI note number (middle C is 60) on which each kind of line may start; it starts within the octave from there.
 * `left` serves a left hand alone and the left hand in similar motion, whose right hand starts an octave higher;
 * in contrary motion, both hands start from `contrary`.
 */
function registers(
  range: Range,
): Readonly<{ right: number; left: number; contrary: number }> {
  if (range.kind === "Octaves" && range.value === 2)
    return { right: 55, left: 43, contrary: 55 };
  if (range.kind === "Octaves" && range.value === 4)
    return { right: 43, left: 31, contrary: 55 };
  return { right: 60, left: 48, contrary: 55 };
}

/** Places the right hand's first note within the octave from `gap` semitones above the left hand's first note. */
function together(
  left: readonly (readonly Pitch[])[],
  right: (gap: number) => readonly (readonly Pitch[])[],
  gap: number,
): Readonly<{
  right: readonly (readonly Pitch[])[];
  left: readonly (readonly Pitch[])[];
}> {
  const first = left[0]?.[0];
  const leftStart = first === undefined ? 60 : PitchMath.midi(first);
  return { right: right(leftStart + gap), left };
}

/**
 * A hand's steps from its starting note, going first in the given direction and coming back.
 * The line is moved by whole octaves so that its starting note lies within the octave from the given MIDI note number.
 */
function line(
  item: Item,
  handStart: Spelling,
  direction: Direction,
  lowest: number,
): Pitch[][] {
  const ladder = Ladder.forShape(item.shape, item.start, handStart);
  const first = startRung(item, ladder, handStart);
  const last = first + sign(direction) * span(item.range, item.shape, ladder);
  const rungs = [
    ...between(first, last).map((rung) => [direction, rung] as const),
    ...between(last, first)
      .slice(1)
      .map((rung) => [opposite(direction), rung] as const),
  ];
  const octaves = PitchMath.floorDiv(
    lowest - PitchMath.midi(ladder.at(direction, first)) + 11,
    12,
  );
  return endOn(
    item,
    rungs.map(([way, rung]) => stepAt(item.shape, ladder, way, rung)),
  ).map((step) => step.map((pitch) => PitchMath.transpose(octaves, pitch)));
}

/**
 * Where a hand's line starts. A hand given the item's own start note begins where the shape begins: on the key note,
 * on the third or fifth of an inverted arpeggio, or on the dominant of a dominant seventh. A hand given another note begins on that note.
 */
function startRung(
  item: Item,
  ladder: Ladder.Ladder,
  handStart: Spelling,
): number {
  if (equals(handStart, item.start)) {
    const shape = item.shape;
    if (shape.kind === "Arpeggio" && shape.inversion === "FirstInversion")
      return 1;
    if (shape.kind === "Arpeggio" && shape.inversion === "SecondInversion")
      return 2;
    return 0;
  }
  return Ladder.rungOf(ladder, handStart) ?? 0;
}

/** How many rungs the line climbs: a number of octaves, or to the fifth note above the start. */
function span(range: Range, shape: Shape, ladder: Ladder.Ladder): number {
  if (range.kind === "Octaves") return range.value * ladder.perOctave;
  return shape.kind === "Arpeggio" ? 2 : 4;
}

/** The notes struck together at a rung: in thirds the rung is the lower note, and in sixths the upper. */
function stepAt(
  shape: Shape,
  ladder: Ladder.Ladder,
  direction: Direction,
  rung: number,
): Pitch[] {
  switch (shape.kind) {
    case "ScaleInThirds":
      return [ladder.at(direction, rung), ladder.at(direction, rung + 2)];
    case "ScaleInSixths":
      return [ladder.at(direction, rung - 5), ladder.at(direction, rung)];
    default:
      return [ladder.at(direction, rung)];
  }
}

/** A dominant seventh ends on the key note, the step above the leading note it reaches last, in place of the note it began on. */
function endOn(item: Item, notes: Pitch[][]): Pitch[][] {
  if (item.shape.kind !== "DominantSeventh") return notes;
  const leadingNote = notes.slice(Math.max(0, notes.length - 2)).flat()[0];
  if (leadingNote === undefined) return notes;
  const keyNote = { spelling: item.start, octave: 4 } satisfies Pitch;
  const octaves =
    PitchMath.floorDiv(
      PitchMath.midi(leadingNote) - PitchMath.midi(keyNote),
      12,
    ) + 1;
  return [
    ...notes.slice(0, Math.max(0, notes.length - 1)),
    [PitchMath.transpose(octaves, keyNote)],
  ];
}

function between(from: number, to: number): number[] {
  const rungs: number[] = [];
  if (from <= to) for (let rung = from; rung <= to; rung++) rungs.push(rung);
  else for (let rung = from; rung >= to; rung--) rungs.push(rung);
  return rungs;
}

function sign(direction: Direction): number {
  return direction === "Up" ? 1 : -1;
}

function opposite(direction: Direction): Direction {
  return direction === "Up" ? "Down" : "Up";
}
