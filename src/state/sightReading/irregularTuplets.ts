/**
 * Tuplets whose notes do not divide evenly among the beats they span, such as eleven eighth notes in the time of six, played over three quarter-note beats.
 * A beat here is the note value of the time signature's lower number, so a quarter note in 6/4 and an eighth note in 6/8.
 */
import { filterMap, maximum } from "#core/list.ts";
import type { NoteValue } from "#state/score/notation.ts";
import type { Note, Step } from "#state/score/step.ts";

/**
 * The most notes in one irregular tuplet among the steps, or 0 when there is none.
 */
export function longest(steps: readonly Step[]): number {
  const counts = steps.flatMap((step) =>
    filterMap(
      (note) => irregularCount(1 / step.timeSignature.beatType, note),
      step.notes,
    ),
  );
  return maximum(counts) ?? 0;
}

/**
 * The number of notes in the tuplet of a note struck here, when the tuplet's notes fall an uneven number to each beat.
 * A note that lasts at least its written length is left out, since a tie carries it on and its length no longer tells how many notes fill a beat.
 */
function irregularCount(beat: number, note: Note): number | undefined {
  const written = writtenLength(note);
  if (note.tuplet === undefined || written === undefined) return undefined;
  return !note.tiedFromPrevious &&
    note.durationWholeNotes > 0 &&
    note.durationWholeNotes < written - tolerance &&
    !isWhole(beat / note.durationWholeNotes)
    ? note.tuplet
    : undefined;
}

function isWhole(value: number): boolean {
  return Math.abs(value - Math.round(value)) < 0.01;
}

const tolerance = 1.0e-6;

/**
 * The length the note's value and dots give it, in whole notes: each dot adds half of what the previous one added.
 */
function writtenLength(note: Note): number | undefined {
  const length = valueLength(note.value);
  return length === undefined ? undefined : length * (2 - 0.5 ** note.dots);
}

function valueLength(value: NoteValue): number | undefined {
  switch (value) {
    case "Whole":
      return 1;
    case "Half":
      return 0.5;
    case "Quarter":
      return 0.25;
    case "Eighth":
      return 0.125;
    case "Sixteenth":
      return 0.0625;
    case "ThirtySecond":
      return 0.03125;
    case "OtherValue":
      return undefined;
  }
}
