import {
  handRest,
  lasting,
  note,
  resting,
  step,
  tied,
} from "#state/fixtures.ts";
import type { Step } from "#state/score/step.ts";
import * as TopVoice from "#state/sightReading/topVoice.ts";

function midisOf(steps: readonly Step[]): number[][] {
  return steps.map((each) => each.notes.map((eachNote) => eachNote.midi));
}

describe("SightReading.TopVoice.steps", () => {
  it("keeps the highest note of a right-hand chord", () => {
    expect(
      midisOf(
        TopVoice.steps([
          step(0, 0, [
            note("RightHand", 60),
            note("RightHand", 67),
            note("RightHand", 64),
          ]),
        ]),
      ),
    ).toEqual([[67]]);
  });

  it("keeps the left hand's notes", () => {
    expect(
      midisOf(
        TopVoice.steps([
          step(0, 0, [
            note("RightHand", 60),
            note("RightHand", 67),
            note("LeftHand", 48),
            note("LeftHand", 55),
          ]),
        ]),
      ),
    ).toEqual([[67, 48, 55]]);
  });

  it("leaves out a lower voice that moves under a held note", () => {
    expect(
      midisOf(
        TopVoice.steps([
          step(0, 0, [lasting(0.5, "RightHand", 72), note("RightHand", 60)]),
          step(1, 0.25, [note("RightHand", 62)]),
        ]),
      ),
    ).toEqual([[72], []]);
  });

  it("takes a lower voice's note where the upper voice is silent", () => {
    expect(
      midisOf(
        TopVoice.steps([
          step(0, 0, [note("RightHand", 72), lasting(0.5, "RightHand", 60)]),
          step(1, 0.25, [note("RightHand", 62)]),
        ]),
      ),
    ).toEqual([[72], [62]]);
  });

  it("keeps the continuation of a kept note's tie", () => {
    expect(
      midisOf(
        TopVoice.steps([
          step(0, 0, [lasting(0.5, "RightHand", 72), note("RightHand", 60)]),
          step(1, 0.25, [tied("RightHand", 72)]),
        ]),
      ),
    ).toEqual([[72], [72]]);
  });

  it("leaves out the continuation of a tie whose note was left out", () => {
    expect(
      midisOf(
        TopVoice.steps([
          step(0, 0, [note("RightHand", 72), lasting(0.5, "RightHand", 60)]),
          step(1, 0.25, [tied("RightHand", 60)]),
        ]),
      ),
    ).toEqual([[72], []]);
  });

  it("keeps the continuation of a tie whose note comes before the steps", () => {
    expect(
      midisOf(
        TopVoice.steps([
          step(0, 0, [tied("RightHand", 72), note("RightHand", 60)]),
        ]),
      ),
    ).toEqual([[72]]);
  });

  it("keeps the continuation of a kept note that ends where it begins", () => {
    expect(
      midisOf(
        TopVoice.steps([
          step(0, 0, [note("RightHand", 72), note("RightHand", 60)]),
          step(1, 0.25, [tied("RightHand", 72), note("RightHand", 64)]),
        ]),
      ),
    ).toEqual([[72], [72]]);
  });

  it("leaves out a right-hand rest while a kept note sounds", () => {
    expect(
      TopVoice.steps([
        step(0, 0, [lasting(0.5, "RightHand", 72)]),
        resting(1, 0.25, [handRest("RightHand", "Quarter")]),
      ]).map((each) => each.rests.length),
    ).toEqual([0, 0]);
  });
});
