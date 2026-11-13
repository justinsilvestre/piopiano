/**
 * Detectors for how the hands share the music, for chords, and for the layout of measures and staves.
 * Each either returns the notes a pattern covers in an excerpt, or an empty list when the pattern is absent,
 * or tells whether the pattern covers a struck note.
 */
import { groupWhile, map2, maximum, unique } from "#core/list.ts";
import type { Hand } from "#state/score/hand.ts";
import type { Clef } from "#state/score/notation.ts";
import type { Clefs, Step } from "#state/score/step.ts";
import type { NoteRef, Struck } from "#state/sightReading/detect.ts";
import * as Detect from "#state/sightReading/detect.ts";

/** The struck notes of the measures in which both hands strike notes. */
export function handsTogether(steps: readonly Step[]): NoteRef[] {
  return measures(steps)
    .filter((notes) => unique(notes.map((each) => each.note.hand)).length === 2)
    .flatMap((notes) => Detect.refsOf(notes));
}

/** The struck notes grouped by measure, in order. */
function measures(steps: readonly Step[]): Struck[][] {
  return groupWhile(
    (a, b) => a.step.measureIndex === b.step.measureIndex,
    Detect.struck(steps),
  ).map(([first, rest]) => [first, ...rest]);
}

/** The notes of every step at which one hand strikes a number of notes that passes the test, such as exactly two. */
export function chords(
  isCounted: (count: number) => boolean,
  steps: readonly Step[],
): NoteRef[] {
  return Detect.byHand(
    (hand, handSteps) =>
      Detect.inHandSteps(hand, handSteps)
        .filter(([, notes]) => isCounted(notes.length))
        .flatMap(([step, notes]) =>
          notes.map((note) => ({ stepIndex: step.index, midi: note.midi })),
        ),
    steps,
  );
}

/** Whether a note is struck at a step at which each hand strikes two notes. */
export function isInFourPartStep({ step }: Struck): boolean {
  return countIn("RightHand", step) === 2 && countIn("LeftHand", step) === 2;
}

function countIn(hand: Hand, step: Step): number {
  return step.notes.filter(
    (note) => note.hand === hand && !note.tiedFromPrevious,
  ).length;
}

/** Whether a struck note belongs to a chord marked to be spread. */
export function isSpread(each: Struck): boolean {
  return each.note.isSpread;
}

/** For each clef change on a staff after the first step, the first notes the staff's hand strikes from the change on. */
export function clefChanges(steps: readonly Step[]): NoteRef[] {
  return Detect.unique([
    ...changesOn((clefs) => clefs.upper, "RightHand", steps),
    ...changesOn((clefs) => clefs.lower, "LeftHand", steps),
  ]);
}

function changesOn(
  staff: (clefs: Clefs) => Clef,
  hand: Hand,
  steps: readonly Step[],
): NoteRef[] {
  const changed = map2(
    (previous, step) => staff(previous.clefs) !== staff(step.clefs),
    steps,
    steps.slice(1),
  );
  return changed.flatMap((isChange, position) =>
    isChange ? firstStruckBy(hand, steps.slice(position + 1)) : [],
  );
}

function firstStruckBy(hand: Hand, steps: readonly Step[]): NoteRef[] {
  const first = Detect.inHandSteps(hand, steps)[0];
  if (first === undefined) return [];
  const [step, notes] = first;
  return notes.map((note) => ({ stepIndex: step.index, midi: note.midi }));
}

/** The struck notes of the first measure, when it begins after its downbeat or is shorter than its time signature. */
export function pickup(steps: readonly Step[]): NoteRef[] {
  const first = steps[0];
  if (first === undefined) return [];
  const firstMeasure = steps.filter(
    (step) => step.measureIndex === first.measureIndex,
  );
  return isShort(first, measureEnd(firstMeasure, steps))
    ? Detect.refsOf(Detect.struck(firstMeasure))
    : [];
}

/** Whether a measure that begins at the given step and ends at the given time begins after its downbeat or is shorter than its time signature. */
export function isShort(first: Step, end: number): boolean {
  const written = first.timeSignature.beats / first.timeSignature.beatType;
  return (
    first.timestamp - first.measureStart > tolerance ||
    end - first.measureStart < written - tolerance
  );
}

/** Where the first measure ends: where the next one starts, or else where its last sound ends. */
function measureEnd(
  firstMeasure: readonly Step[],
  steps: readonly Step[],
): number {
  const next = steps[firstMeasure.length];
  if (next !== undefined) return next.measureStart;
  return (
    maximum(firstMeasure.map((step) => step.timestamp + longest(step))) ?? 0
  );
}

function longest(step: Step): number {
  return (
    maximum([
      ...step.notes.map((note) => note.durationWholeNotes),
      ...step.rests.map((rest) => rest.durationWholeNotes),
    ]) ?? 0
  );
}

const tolerance = 1.0e-6;
