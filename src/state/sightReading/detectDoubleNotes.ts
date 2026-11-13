/**
 * Detectors for double notes: a hand moving through several two-note intervals of a third or a sixth in a row, at a quick pace.
 * A two-note interval that is not part of such a run is a two-note chord.
 */
import { groupWhile, maximum } from "#core/list.ts";
import type { Note, Step } from "#state/score/step.ts";
import type { NoteRef } from "#state/sightReading/detect.ts";
import * as Detect from "#state/sightReading/detect.ts";
import * as DetectTexture from "#state/sightReading/detectTexture.ts";

/** The notes of every run of at least three consecutive two-note thirds or sixths of eighth-note length or shorter in one hand. */
export function doubleNotes(steps: readonly Step[]): NoteRef[] {
  return Detect.byHand(
    (hand, handSteps) =>
      runsOf(
        Detect.inHandSteps(hand, handSteps).filter(([, notes]) =>
          isQuickDouble(notes),
        ),
      )
        .flat()
        .flatMap(([step, notes]) =>
          notes.map((note) => ({ stepIndex: step.index, midi: note.midi })),
        ),
    steps,
  );
}

/** The notes where one hand strikes exactly two, apart from those in double notes. */
export function twoNoteChords(steps: readonly Step[]): NoteRef[] {
  const double = new Set(
    doubleNotes(steps).map((each) => `${each.stepIndex},${each.midi}`),
  );
  return DetectTexture.chords((count) => count === 2, steps).filter(
    (each) => !double.has(`${each.stepIndex},${each.midi}`),
  );
}

/** The fewest strikes that make a run of double notes. */
export const minimumRun = 3;

/** The runs, of at least the shortest length that counts, among one hand's strikes of quick double notes, in order. */
function runsOf(
  quickDoubles: readonly (readonly [Step, readonly Note[]])[],
): (readonly [Step, readonly Note[]])[][] {
  return groupWhile(isRightAfter, quickDoubles)
    .map(([first, rest]) => [first, ...rest])
    .filter((run) => run.length >= minimumRun);
}

/** Whether the notes one hand strikes together are a third or a sixth of an eighth note's length or shorter. */
export function isQuickDouble(notes: readonly Note[]): boolean {
  const [low, high] = notes;
  if (notes.length !== 2 || low === undefined || high === undefined)
    return false;
  return (
    [3, 4, 8, 9].includes(Math.abs(high.midi - low.midi)) &&
    notes.every((each) => each.durationWholeNotes <= 0.125 + 1.0e-6)
  );
}

/** Whether the second step begins just when the notes of the first end. */
export function isRightAfter(
  [before, notes]: readonly [Step, readonly Note[]],
  [after]: readonly [Step, readonly Note[]],
): boolean {
  return Math.abs(before.timestamp + longest(notes) - after.timestamp) < 1.0e-6;
}

function longest(notes: readonly Note[]): number {
  return maximum(notes.map((note) => note.durationWholeNotes)) ?? 0;
}
