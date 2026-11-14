/** Passing and neighbor tones: notes outside the chord that move by step between notes of a chord. */
import {
  eventOf,
  type Heard,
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

/**
 * How much of a passing or neighbor tone's definition a note outside its chord meets: being outside the chord, being approached by step,
 * and being left by step as the definition says. Until the next note in its line is heard, the first two are all that can be met.
 */
export const OPEN_EMBELLISHMENT_FIT = 2 / 3;

/** The conditions of a passing or neighbor tone's definition, as the analysis checks them. */
export const embellishmentConditions = {
  approached: "It lies outside the chord and is approached by step.",
  passingLeft: "It is left by step in the same direction.",
  neighborLeft: "It returns by step to the note it left.",
} as const;

/** How a note moves between the notes around it in its line: the shape a passing or neighbor tone has, whatever the chords. */
export type EmbellishmentShape = Readonly<{
  kind: "Passing" | "Neighbor";
  before: ObservedNote;
  after: ObservedNote;
  /** Whether the note falls on a stronger beat than the note it moves to. */
  isAccented: boolean;
}>;

/**
 * The shape of a passing or neighbor tone that the note has in its line, once the note after it has been heard, if it has one:
 * reached by step and left by step, in the same direction for a passing tone and returning to the same note for a neighbor tone.
 */
export function embellishmentShapeOf(
  heard: Heard,
  note: ObservedNote,
): EmbellishmentShape | undefined {
  const before = previousInLine(heard, note);
  const after = nextInLine(heard, note);
  if (
    before === undefined ||
    after === undefined ||
    !isStep(before.midi, note.midi) ||
    !isStep(note.midi, after.midi)
  )
    return undefined;
  const isOnward =
    Math.sign(after.midi - note.midi) === Math.sign(note.midi - before.midi);
  if (!isOnward && after.midi !== before.midi) return undefined;
  return {
    kind: isOnward ? "Passing" : "Neighbor",
    before,
    after,
    isAccented: weightOf(heard, note) > weightOf(heard, after),
  };
}

function weightOf(heard: Heard, note: ObservedNote): number {
  return eventOf(heard, note.eventIndex)?.metricWeight ?? 0;
}
