/**
 * Detectors for eighth notes, told apart by whether they come in runs.
 * A run is a series of a hand's eighth notes, each starting where the one before ends, across barlines; a chord counts as one note.
 * A rest, a tie, or a note of another value ends a run.
 */
import { groupWhile } from "#core/list.ts";
import type { Note, Step } from "#state/score/step.ts";
import type { NoteRef } from "#state/sightReading/detect.ts";
import * as Detect from "#state/sightReading/detect.ts";
import * as DetectRhythm from "#state/sightReading/detectRhythm.ts";

/** A step at which one hand strikes notes, with the notes it strikes there. */
export type Strike = readonly [Step, readonly Note[]];

/** The fewest eighth notes in a row that count as a run. */
export const minimumRun = 4;

/** The eighth notes of runs of at least `minimumRun` strikes. */
export function inFours(steps: readonly Step[]): NoteRef[] {
  return Detect.byHand(
    (hand, handSteps) =>
      runsOf(Detect.inHandSteps(hand, handSteps))
        .filter((run) => run.length >= minimumRun)
        .flat()
        .flatMap(eighthRefs),
    steps,
  );
}

/** The struck eighth notes outside such runs, including tied eighth notes and those in tuplets. */
export function inPairs(steps: readonly Step[]): NoteRef[] {
  const inRuns = new Set(
    inFours(steps).map((each) => `${each.stepIndex},${each.midi}`),
  );
  return Detect.unique(
    Detect.struckWhere(
      (each) => DetectRhythm.hasValue("Eighth", 0, each),
      steps,
    ).filter((each) => !inRuns.has(`${each.stepIndex},${each.midi}`)),
  );
}

/** The runs, of any length, among one hand's strikes in order. */
export function runsOf(strikes: readonly Strike[]): Strike[][] {
  return groupWhile(
    (before, after) =>
      isEighth(before) && isEighth(after) && isRightAfter(before, after),
    strikes,
  )
    .map(([first, rest]) => [first, ...rest])
    .filter((run) => {
      const first = run[0];
      return first !== undefined && isEighth(first);
    });
}

function eighthRefs([step, notes]: Strike): NoteRef[] {
  return notes
    .filter((note) => isPlainEighth(step, note))
    .map((note) => ({ stepIndex: step.index, midi: note.midi }));
}

/** Whether a strike holds an eighth note that can be part of a run. */
function isEighth([step, notes]: Strike): boolean {
  return notes.some((note) => isPlainEighth(step, note));
}

/** An undotted eighth note outside a tuplet that sounds for just its written length, so that no tie carries it on. */
export function isPlainEighth(step: Step, note: Note): boolean {
  return (
    DetectRhythm.hasValue("Eighth", 0, { step, note }) &&
    note.tuplet === undefined &&
    Math.abs(note.durationWholeNotes - eighthLength) < 1.0e-6
  );
}

/** Whether the second strike begins just when an eighth note of the first ends. */
export function isRightAfter([before]: Strike, [after]: Strike): boolean {
  return Math.abs(before.timestamp + eighthLength - after.timestamp) < 1.0e-6;
}

const eighthLength = 0.125;
