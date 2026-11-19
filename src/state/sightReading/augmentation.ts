/**
 * Rhythmic augmentation: every note value doubled, and the meter rewritten so that the barlines still fall in the same places.
 * Only meters whose doubled measure is a common meter of its own are augmented: 2/4 becomes 4/4, and 3/8 becomes 3/4.
 */

import type { TimeSignature } from "#state/score/measure.ts";
import * as Measure from "#state/score/measure.ts";
import type { NoteValue } from "#state/score/notation.ts";
import type { Note, Rest, Step } from "#state/score/step.ts";

/**
 * The meter that a measure of the given meter becomes once its note values are doubled, if it is augmented at all.
 */
export function timeSignature(given: TimeSignature): TimeSignature | undefined {
  if (Measure.isSameTimeSignature(given, { beats: 2, beatType: 4 }))
    return { beats: 4, beatType: 4 };
  if (Measure.isSameTimeSignature(given, { beats: 3, beatType: 8 }))
    return { beats: 3, beatType: 4 };
  return undefined;
}

/**
 * The steps of an excerpt with every note value doubled, or nothing when a step is in a meter that is not augmented
 * or a note or rest has a value with no written double, as a whole note has.
 * A rest that fills its measure keeps its value, since it is written the same in any meter.
 */
export function steps(given: readonly Step[]): Step[] | undefined {
  return all(step, given);
}

function step(given: Step): Step | undefined {
  const time = timeSignature(given.timeSignature);
  const notes = all(note, given.notes);
  const rests = all(rest, given.rests);
  if (time === undefined || notes === undefined || rests === undefined)
    return undefined;
  return {
    ...given,
    timestamp: 2 * given.timestamp,
    measureStart: 2 * given.measureStart,
    performedAt: 2 * given.performedAt,
    timeSignature: time,
    beatLength: 1 / time.beatType,
    notes,
    rests,
  };
}

function note(given: Note): Note | undefined {
  const value = doubled(given.value);
  return value === undefined
    ? undefined
    : { ...given, value, durationWholeNotes: 2 * given.durationWholeNotes };
}

function rest(given: Rest): Rest | undefined {
  if (given.wholeMeasure)
    return { ...given, durationWholeNotes: 2 * given.durationWholeNotes };
  const value = doubled(given.value);
  return value === undefined
    ? undefined
    : { ...given, value, durationWholeNotes: 2 * given.durationWholeNotes };
}

function doubled(value: NoteValue): NoteValue | undefined {
  switch (value) {
    case "Half":
      return "Whole";
    case "Quarter":
      return "Half";
    case "Eighth":
      return "Quarter";
    case "Sixteenth":
      return "Eighth";
    case "ThirtySecond":
      return "Sixteenth";
    default:
      return undefined;
  }
}

function all<A, B>(
  convert: (item: A) => B | undefined,
  items: readonly A[],
): B[] | undefined {
  const converted: B[] = [];
  for (const item of items) {
    const result = convert(item);
    if (result === undefined) return undefined;
    converted.push(result);
  }
  return converted;
}
