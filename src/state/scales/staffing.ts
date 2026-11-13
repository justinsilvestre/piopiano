/** How each measure of a hand's staff is written: its clef, and any octave sign. */
import { idiv } from "#core/basics.ts";
import { sortBy } from "#core/compare.ts";
import { maximum } from "#core/list.ts";
import * as Pitch from "#state/scales/pitch.ts";
import type { Pitch as WrittenPitch } from "#state/scales/pitches.ts";
import type { Hand } from "#state/score/hand.ts";

export type Clef = "Treble" | "Bass";

/** `octaveShift` is how many octaves the notes sound above (positive) or below (negative) where they are written: 0, or ±1 for an 8va or 8vb sign. */
export type Staffing = Readonly<{
  clef: Clef;
  octaveShift: number;
}>;

/** The most leger lines a note may need before an octave sign or a clef change is used. */
const mostLegerLines = 3;

/**
 * One choice per measure, given the hand that plays the staff and the notes of each of its measures.
 * A staff keeps its clef while the notes fit it with at most three leger lines, and otherwise changes clef.
 * An octave sign is used only where neither clef would do: an 8va above a treble staff, or an 8vb below a bass staff.
 */
export function forMeasures(
  hand: Hand,
  measures: readonly (readonly WrittenPitch[])[],
): Staffing[] {
  const chosen: Staffing[] = [];
  for (const notes of measures) {
    const current = chosen[chosen.length - 1]?.clef ?? usualClef(hand);
    chosen.push(choose(choices(current), notes));
  }
  return chosen;
}

function usualClef(hand: Hand): Clef {
  return hand === "RightHand" ? "Treble" : "Bass";
}

/** The choices in order of preference: the current clef, the other clef, then each clef with its octave sign. */
function choices(current: Clef): Staffing[] {
  const other: Clef = current === "Treble" ? "Bass" : "Treble";
  return [
    ...[current, other].map((clef) => ({ clef, octaveShift: 0 })),
    ...[current, other].map(withOctaveSign),
  ];
}

function withOctaveSign(clef: Clef): Staffing {
  return clef === "Treble"
    ? { clef: "Treble", octaveShift: 1 }
    : { clef: "Bass", octaveShift: -1 };
}

/** The first choice under which every note fits, or else the one that needs the fewest leger lines. */
function choose(
  options: readonly Staffing[],
  notes: readonly WrittenPitch[],
): Staffing {
  const need = (staffing: Staffing): number =>
    maximum(notes.map((note) => legerLines(staffing, note))) ?? 0;
  const fallback = sortBy(need, options)[0] ?? {
    clef: "Treble",
    octaveShift: 0,
  };
  return (
    options.find((staffing) => need(staffing) <= mostLegerLines) ?? fallback
  );
}

/** How many leger lines a note needs above or below the staff. */
function legerLines(staffing: Staffing, pitch: WrittenPitch): number {
  const position = Pitch.staffPosition(pitch) - 7 * staffing.octaveShift;
  // Treble: E4 and F5. Bass: G2 and A3.
  const [bottomLine, topLine] =
    staffing.clef === "Treble" ? [30, 38] : [18, 26];
  return Math.max(
    0,
    idiv(Math.max(position - topLine, bottomLine - position), 2),
  );
}
