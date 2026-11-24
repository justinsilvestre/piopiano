import { describe, expect, it } from "vitest";
import { notesOfBeat } from "#state/harmonicAnalysis/engine/layers/chords/notesOfBeat.ts";
import { heardUpTo } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  stepsOf,
  type TestEvent,
} from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";
import { nameOf } from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import type { TimeSignature } from "#state/score/measure.ts";

/** Sixteenth notes in 4/4 at the given times, each in the right hand unless its name ends in "L". */
const sixteenths = (...placed: readonly [number, string][]): TestEvent[] =>
  placed.map(([at, name]) => ({
    at,
    notes: [
      name.endsWith("L")
        ? { name: name.slice(0, -1), length: 1 / 16, hand: "LeftHand" }
        : { name, length: 1 / 16 },
    ],
  }));

function beatAt(
  events: readonly TestEvent[],
  eventIndex: number,
  timeSignature?: TimeSignature,
) {
  const steps = stepsOf(events).map((step) =>
    timeSignature === undefined
      ? step
      : { ...step, timeSignature, beatLength: 3 / timeSignature.beatType },
  );
  return notesOfBeat(heardUpTo(observe(steps), eventIndex));
}

const namesOf = (beat: ReturnType<typeof notesOfBeat>) =>
  beat.notes.map((note) => nameOf(note.spelling));

describe("notesOfBeat", () => {
  it("takes every note struck in the beat so far", () => {
    expect(
      namesOf(
        beatAt(sixteenths([0, "G4"], [1 / 16, "C5"], [2 / 16, "E3L"]), 2),
      ),
    ).toEqual(["G", "C", "E"]);
  });

  it("leaves out the notes of the beat before", () => {
    expect(
      namesOf(
        beatAt(sixteenths([3 / 16, "G4"], [4 / 16, "C5"], [5 / 16, "E3L"]), 2),
      ),
    ).toEqual(["C", "E"]);
  });

  it("leaves out the notes of the beat still to come", () => {
    expect(
      namesOf(
        beatAt(sixteenths([0, "G4"], [1 / 16, "C5"], [2 / 16, "E3L"]), 1),
      ),
    ).toEqual(["G", "C"]);
  });

  it("keeps a note held into the beat, though it stops sounding within it", () => {
    const events: TestEvent[] = [
      { at: 0, notes: [{ name: "C3", length: 5 / 16, hand: "LeftHand" }] },
      ...sixteenths([1 / 4, "E4"], [6 / 16, "G4"]),
    ];
    expect(namesOf(beatAt(events, 2))).toEqual(["C", "E", "G"]);
  });

  it("counts a dotted quarter as the beat in 6/8", () => {
    expect(
      namesOf(
        beatAt(sixteenths([0, "C4"], [1 / 8, "E4"], [2 / 8, "G4"]), 2, {
          beats: 6,
          beatType: 8,
        }),
      ),
    ).toEqual(["C", "E", "G"]);
  });

  it("begins at the first event of the beat", () => {
    expect(
      beatAt(sixteenths([3 / 16, "G4"], [4 / 16, "C5"], [5 / 16, "E3L"]), 2)
        .start,
    ).toBe(1);
  });
});
