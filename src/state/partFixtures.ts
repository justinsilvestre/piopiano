/**
 * Short pieces whose music crosses barlines in many ways, and the runs of their measures that a candidate excerpt could cover,
 * for checking that measurements combined from measures equal those of the steps the measures hold.
 */
import { range } from "#core/basics.ts";
import { groupWhile } from "#core/list.ts";
import * as Fixtures from "#state/fixtures.ts";
import {
  chord,
  handRest,
  lasting,
  note,
  tied,
  valued,
} from "#state/fixtures.ts";
import type { Hand } from "#state/score/hand.ts";
import type { Clef } from "#state/score/notation.ts";
import type { Note, Rest, Step } from "#state/score/step.ts";

/** A run of consecutive measures, each as its steps. */
export type Run = readonly (readonly Step[])[];

/** Every run of consecutive measures, with the first step's tied notes counted as struck, as a candidate excerpt measures them. */
export function runs(steps: readonly Step[]): Run[] {
  return writtenRuns(steps).map(opening);
}

function writtenRuns(steps: readonly Step[]): Run[] {
  const measures = groupWhile(
    (a, b) => a.measureIndex === b.measureIndex,
    steps,
  ).map(([first, rest]) => [first, ...rest]);
  const count = measures.length;
  return range(0, count - 1).flatMap((first) =>
    range(first + 1, count).map((end) => measures.slice(first, end)),
  );
}

function opening(run: Run): Run {
  const [firstMeasure, ...rest] = run;
  const [first, ...later] = firstMeasure ?? [];
  if (first === undefined) return run;
  return [
    [
      {
        ...first,
        notes: first.notes.map((each) => ({
          ...each,
          tiedFromPrevious: false,
        })),
      },
      ...later,
    ],
    ...rest,
  ];
}

/** A note or chord struck, or continued, at a place in the measure, in whole notes, with some changes to its step. */
type Event = Readonly<{
  at: number;
  notes: readonly Note[];
  change: (step: Step) => Step;
}>;

function at(offset: number, notes: readonly Note[]): Event {
  return { at: offset, notes, change: (step) => step };
}

function changed(change: (step: Step) => Step, event: Event): Event {
  return { ...event, change: (step) => change(event.change(step)) };
}

/** Steps from measures, each given its start and its events. */
function pieceOf(
  measures: readonly (readonly [number, readonly Event[]])[],
): Step[] {
  return measures
    .flatMap(([start, events], index) =>
      events.map((event) => stepOf(index, start, event)),
    )
    .map((step, position) => ({ ...step, index: position }));
}

function stepOf(measureIndex: number, start: number, event: Event): Step {
  const plain = Fixtures.step(0, start + event.at, event.notes);
  return event.change({
    ...plain,
    measureIndex,
    measureNumber: measureIndex + 1,
    measureStart: start,
  });
}

function inMeasures(measures: readonly (readonly Event[])[]): Step[] {
  return pieceOf(measures.map((events, index) => [index, events]));
}

function eighth(hand: Hand, midi: number): Note {
  return valued("Eighth", 0, hand, midi);
}

function triplet(hand: Hand, midi: number): Note {
  return {
    ...lasting(1 / 12, hand, midi),
    value: "Eighth",
    tuplet: 3,
  };
}

export const tiesAndLeaps = inMeasures([
  [
    at(0, [note("RightHand", 60), lasting(1, "LeftHand", 48)]),
    at(0.25, [note("RightHand", 64)]),
    at(0.5, [lasting(0.75, "RightHand", 67)]),
  ],
  [
    at(0, [tied("RightHand", 67), lasting(0.5, "LeftHand", 43)]),
    at(0.25, [note("RightHand", 79)]),
    at(0.5, [
      valued("Eighth", 1, "RightHand", 76),
      lasting(0.5, "LeftHand", 50),
    ]),
    at(0.6875, [valued("Sixteenth", 0, "RightHand", 74)]),
    at(0.75, [note("RightHand", 72)]),
  ],
  [
    at(0, [triplet("RightHand", 60)]),
    at(1 / 12, [triplet("RightHand", 62)]),
    at(2 / 12, [triplet("RightHand", 64)]),
    at(0.25, [...chord("RightHand", [65, 69]), ...chord("LeftHand", [41, 48])]),
    at(0.5, [lasting(0.5, "RightHand", 60), lasting(0.5, "LeftHand", 41)]),
    at(0.75, [note("LeftHand", 53)]),
  ],
  [
    at(0, [valued("Quarter", 1, "RightHand", 72)]),
    at(0.375, [eighth("RightHand", 71)]),
    at(0.5, [note("RightHand", 59), note("LeftHand", 36)]),
    at(0.75, [lasting(0.5, "RightHand", 74)]),
  ],
  [
    at(0, [tied("RightHand", 74), lasting(1, "LeftHand", 31)]),
    at(0.5, [note("RightHand", 72)]),
    at(0.75, [note("RightHand", 84)]),
  ],
]);

const doubleNotes = inMeasures([
  [
    at(0, [lasting(0.5, "LeftHand", 48)]),
    at(0.5, [eighth("RightHand", 60), eighth("RightHand", 64)]),
    at(0.625, [eighth("RightHand", 62), eighth("RightHand", 65)]),
    at(0.75, [eighth("RightHand", 64), eighth("RightHand", 67)]),
    at(0.875, [eighth("RightHand", 65), eighth("RightHand", 69)]),
  ],
  [
    at(0, [eighth("RightHand", 67), eighth("RightHand", 71)]),
    at(0.125, [eighth("RightHand", 69), eighth("RightHand", 72)]),
    at(0.25, [note("LeftHand", 43), ...chord("RightHand", [72, 76])]),
    at(0.5, [eighth("RightHand", 74), eighth("RightHand", 77)]),
    at(0.75, chord("RightHand", [72, 76])),
  ],
  [
    at(0, [eighth("RightHand", 60), eighth("RightHand", 64)]),
    at(0.25, [eighth("RightHand", 62), eighth("RightHand", 65)]),
    at(0.5, chord("RightHand", [64, 67, 69])),
    at(0.75, chord("LeftHand", [36, 37])),
  ],
  [
    at(0, [eighth("RightHand", 72), eighth("LeftHand", 48)]),
    at(0.125, [eighth("LeftHand", 45), eighth("LeftHand", 48)]),
    at(0.25, [eighth("LeftHand", 47), eighth("LeftHand", 50)]),
    at(0.375, [eighth("LeftHand", 48), eighth("LeftHand", 52)]),
    at(0.5, [lasting(0.5, "RightHand", 72)]),
  ],
]);

const clefsAndTempos = inMeasures([
  [
    at(0, [note("RightHand", 60)]),
    changed(
      (step) => withRests([handRest("LeftHand", "Quarter")], step),
      at(0.25, []),
    ),
    at(0.5, [note("RightHand", 62), note("LeftHand", 48)]),
    changed(
      (step) => withRests([handRest("RightHand", "Eighth")], step),
      at(0.75, [note("LeftHand", 50)]),
    ),
  ],
  [
    changed(
      (step) => withLower("Treble", step),
      at(0, [note("RightHand", 64), note("LeftHand", 55)]),
    ),
    changed(
      (step) => withLower("Treble", step),
      at(0.5, [note("RightHand", 65), ornamented("RightHand", 69)]),
    ),
    changed(
      (step) => withLower("Treble", step),
      at(0.75, [note("LeftHand", 57)]),
    ),
  ],
  [
    changed(
      (step) => withBpm(90, withLower("Treble", step)),
      at(0, [note("RightHand", 68)]),
    ),
    changed(
      (step) =>
        withRests(
          [
            {
              hand: "LeftHand",
              durationWholeNotes: 1,
              value: "Whole",
              dots: 0,
              wholeMeasure: true,
            },
          ],
          withLower("Treble", step),
        ),
      at(0.25, []),
    ),
    changed((step) => withBpm(90, step), at(0.5, [note("RightHand", 61)])),
    changed(
      (step) => withTempoMark(withBpm(90, step)),
      at(0.75, [note("RightHand", 71)]),
    ),
  ],
  [
    changed(
      (step) => withBpm(90, step),
      at(0, [note("RightHand", 72), note("LeftHand", 48)]),
    ),
    changed(
      (step) => withDynamic(withBpm(90, step)),
      at(0.5, [note("RightHand", 71)]),
    ),
    changed(
      (step) => withRests([handRest("LeftHand", "Half")], withBpm(90, step)),
      at(0.75, [note("RightHand", 69)]),
    ),
  ],
]);

const withPickup = pieceOf([
  [0, [at(0, [note("RightHand", 67)])]],
  [
    0.25,
    [
      at(0, [lasting(0.5, "RightHand", 72), lasting(1, "LeftHand", 48)]),
      at(0.5, [note("RightHand", 71)]),
      at(0.75, [eighth("RightHand", 69)]),
      at(0.875, [eighth("RightHand", 67)]),
    ],
  ],
  [
    1.25,
    [
      at(0, [lasting(0.75, "RightHand", 65), lasting(0.5, "LeftHand", 41)]),
      at(0.5, [note("LeftHand", 43)]),
      at(0.75, [note("RightHand", 67)]),
    ],
  ],
  [2.25, [at(0, [lasting(1, "RightHand", 72), lasting(1, "LeftHand", 48)])]],
]);

export const heldNotes = inMeasures([
  [
    at(0, [lasting(1.5, "LeftHand", 48), note("RightHand", 72)]),
    at(0.375, [eighth("RightHand", 74)]),
    at(0.5, [note("RightHand", 76)]),
    at(0.875, [eighth("RightHand", 77)]),
  ],
  [
    at(0, [note("RightHand", 79)]),
    at(0.5, [lasting(0.75, "LeftHand", 43), note("RightHand", 77)]),
    at(0.625, [eighth("RightHand", 76)]),
    at(0.75, [note("RightHand", 74)]),
  ],
  [
    at(0, [tied("LeftHand", 43)]),
    at(0.125, [eighth("RightHand", 72)]),
    at(0.25, [note("RightHand", 71)]),
    at(0.5, [
      note("RightHand", 69),
      ...[41, 45, 48].map((midi) => lasting(0.5, "LeftHand", midi)),
    ]),
    at(0.875, [eighth("RightHand", 67)]),
  ],
  [at(0, [lasting(1, "RightHand", 65), lasting(1, "LeftHand", 41)])],
]);

export const eighthRuns = inMeasures([
  [
    at(0, [note("RightHand", 60), lasting(0.5, "LeftHand", 48)]),
    at(0.25, [eighth("RightHand", 62)]),
    at(0.375, [eighth("RightHand", 64)]),
    at(0.5, [eighth("RightHand", 65), note("LeftHand", 50)]),
    at(0.625, [eighth("RightHand", 67)]),
    at(0.75, [eighth("RightHand", 69), eighth("LeftHand", 52)]),
    at(0.875, [eighth("RightHand", 71), eighth("LeftHand", 53)]),
  ],
  [
    at(0, [
      eighth("RightHand", 72),
      eighth("RightHand", 76),
      eighth("LeftHand", 55),
    ]),
    at(0.125, [eighth("LeftHand", 57)]),
    at(0.25, [note("RightHand", 72), note("LeftHand", 48)]),
    at(0.5, [tiedOnEighth("RightHand", 71), note("LeftHand", 50)]),
    at(0.75, [eighth("RightHand", 69)]),
    at(0.875, [eighth("RightHand", 67)]),
  ],
  [
    at(0, [eighth("RightHand", 65)]),
    at(0.125, [eighth("RightHand", 64)]),
    at(0.25, [note("RightHand", 62), lasting(0.75, "LeftHand", 48)]),
    at(0.5, [lasting(0.5, "RightHand", 60)]),
  ],
]);

/** Four measures of G minor, written with two flats, with the right hand's raised seventh and a left hand that moves between G and D. */
export const inGMinor = inMeasures([
  [
    at(0, [lasting(0.5, "RightHand", 67), lasting(1, "LeftHand", 43)]),
    at(0.5, [note("RightHand", 70)]),
    at(0.75, [note("RightHand", 74)]),
  ],
  [
    at(0, [note("RightHand", 72), lasting(0.5, "LeftHand", 50)]),
    at(0.25, [note("RightHand", 70)]),
    at(0.5, [lasting(0.5, "RightHand", 69), lasting(0.5, "LeftHand", 38)]),
  ],
  [
    at(0, [note("RightHand", 66), lasting(1, "LeftHand", 50)]),
    at(0.25, [note("RightHand", 67)]),
    at(0.5, [note("RightHand", 69)]),
    at(0.75, [note("RightHand", 66)]),
  ],
  [at(0, [lasting(1, "RightHand", 67), lasting(1, "LeftHand", 43)])],
]).map((step) => ({
  ...step,
  notes: step.notes.map(spelledInFlats),
  keySignature: { fifths: -2, mode: undefined },
}));

/** Each piece's name and steps. */
export const pieces = [
  ["ties, leaps, and triplets", tiesAndLeaps],
  ["double notes", doubleNotes],
  ["clefs, tempos, and rests", clefsAndTempos],
  ["a pickup", withPickup],
  ["held notes", heldNotes],
  ["eighth-note runs", eighthRuns],
  ["G minor with two flats", inGMinor],
] satisfies (readonly [string, Step[]])[];

/** The note with B flat spelled as such rather than as A sharp. */
function spelledInFlats(note: Note): Note {
  return note.spelling.letter === "A" && note.spelling.alter === 1
    ? { ...note, spelling: { letter: "B", alter: -1 } }
    : note;
}

/** An eighth note tied over into another eighth note. */
function tiedOnEighth(hand: Hand, midi: number): Note {
  return { ...eighth(hand, midi), durationWholeNotes: 0.25 };
}

function ornamented(hand: Hand, midi: number): Note {
  return { ...note(hand, midi), ornament: "Trill" };
}

function withRests(rests: readonly Rest[], step: Step): Step {
  return { ...step, rests };
}

function withLower(clef: Clef, step: Step): Step {
  return { ...step, clefs: { upper: step.clefs.upper, lower: clef } };
}

function withBpm(bpm: number, step: Step): Step {
  return { ...step, bpm };
}

function withTempoMark(step: Step): Step {
  return { ...step, marksTempoChange: true };
}

function withDynamic(step: Step): Step {
  return { ...step, marksDynamic: true };
}
