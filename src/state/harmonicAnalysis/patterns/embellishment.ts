/** Passing and neighbor tones: notes outside the chord that move by step between notes of a chord. */
import {
  type Context,
  isChordTone,
} from "#state/harmonicAnalysis/engine/context.ts";
import {
  eventOf,
  nextInLine,
  previousInLine,
} from "#state/harmonicAnalysis/observations/heard.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/observations/observations.ts";
import { isStep } from "#state/harmonicAnalysis/observations/pitch.ts";
import {
  kostka,
  type Pattern,
} from "#state/harmonicAnalysis/patterns/pattern.ts";

export const passingTone: Pattern = {
  id: "passing-tone",
  name: "Passing tone",
  layer: "Melody",
  definition:
    "A note outside the chord that is approached by step and left by step in the same direction, filling the space between two other notes. Two passing tones in a row can fill a fourth.",
  citation: kostka(186),
  presupposes: ["triad-Major"],
};

export const neighborTone: Pattern = {
  id: "neighbor-tone",
  name: "Neighbor tone",
  layer: "Melody",
  definition:
    "A note outside the chord that leaves a note by step and returns to it by step in the opposite direction. It is accented when it falls on a stronger part of the meter than the note it returns to.",
  citation: kostka(195),
  presupposes: ["triad-Major"],
};

/** What a note outside its chord is heard as so far. `Open` means it has been approached as an embellishment and has not moved on yet. */
export type Embellishment =
  | Readonly<{
      kind: "Passing" | "Neighbor";
      before: ObservedNote;
      after: ObservedNote;
      isAccented: boolean;
    }>
  | Readonly<{ kind: "Open"; before: ObservedNote }>
  | Readonly<{ kind: "Unexplained" }>;

/** The longest run of passing tones in a row between two chord tones. */
const MOST_PASSING_IN_A_ROW = 2;

/** How a note outside its chord embellishes the notes around it in its line, as far as they have been heard. */
export function embellishmentOf(
  context: Context,
  note: ObservedNote,
): Embellishment {
  const before = previousInLine(context.heard, note);
  if (before === undefined || !isStep(before.midi, note.midi))
    return { kind: "Unexplained" };
  const direction = Math.sign(note.midi - before.midi);
  const after = nextInLine(context.heard, note);
  if (after === undefined)
    return isApproachedByPassing(context, note, direction)
      ? { kind: "Open", before }
      : { kind: "Unexplained" };
  if (!isStep(note.midi, after.midi)) return { kind: "Unexplained" };
  const isAccented = weightOf(context, note) > weightOf(context, after);
  if (Math.sign(after.midi - note.midi) === -direction)
    return after.midi === before.midi &&
      isChordTone(context, before) &&
      isChordTone(context, after)
      ? { kind: "Neighbor", before, after, isAccented }
      : { kind: "Unexplained" };
  if (!isApproachedByPassing(context, note, direction))
    return { kind: "Unexplained" };
  return passingOnward(context, note, after, direction, isAccented, before);
}

/** Whether the line reaches the note from a chord tone by steps in one direction, through at most one other passing tone. */
function isApproachedByPassing(
  context: Context,
  note: ObservedNote,
  direction: number,
): boolean {
  let current = note;
  for (let run = 0; run < MOST_PASSING_IN_A_ROW; run++) {
    const before = previousInLine(context.heard, current);
    if (
      before === undefined ||
      !isStep(before.midi, current.midi) ||
      Math.sign(current.midi - before.midi) !== direction
    )
      return false;
    if (isChordTone(context, before)) return true;
    current = before;
  }
  return false;
}

/** Whether the line goes on from the note to a chord tone by steps in the same direction, as far as it has been heard. */
function passingOnward(
  context: Context,
  note: ObservedNote,
  after: ObservedNote,
  direction: number,
  isAccented: boolean,
  before: ObservedNote,
): Embellishment {
  if (isChordTone(context, after))
    return { kind: "Passing", before, after, isAccented };
  const further = nextInLine(context.heard, after);
  if (further === undefined) return { kind: "Open", before };
  return isStep(after.midi, further.midi) &&
    Math.sign(further.midi - after.midi) === direction &&
    isChordTone(context, further) &&
    isApproachedByPassing(context, note, direction)
    ? { kind: "Passing", before, after, isAccented }
    : { kind: "Unexplained" };
}

function weightOf(context: Context, note: ObservedNote): number {
  return eventOf(context.heard, note.eventIndex)?.metricWeight ?? 0;
}
