import { handRest, inTime, resting, step, valued } from "#state/fixtures.ts";
import type { NoteValue } from "#state/score/notation.ts";
import type { Step } from "#state/score/step.ts";
import * as Augmentation from "#state/sightReading/augmentation.ts";

/** A step in 2/4 at the given time, striking one note of the given value in the right hand. */
function inTwoFour(timestamp: number, value: NoteValue): Step {
  return inTime(2, 4, step(0, timestamp, [valued(value, 0, "RightHand", 60)]));
}

function firstOf(steps: readonly Step[] | undefined): Step | undefined {
  return steps?.[0];
}

describe("SightReading.Augmentation", () => {
  describe("timeSignature", () => {
    it("rewrites 2/4 as 4/4", () => {
      expect(Augmentation.timeSignature({ beats: 2, beatType: 4 })).toEqual({
        beats: 4,
        beatType: 4,
      });
    });

    it("rewrites 3/8 as 3/4", () => {
      expect(Augmentation.timeSignature({ beats: 3, beatType: 8 })).toEqual({
        beats: 3,
        beatType: 4,
      });
    });

    it("leaves 3/4 alone", () => {
      expect(
        Augmentation.timeSignature({ beats: 3, beatType: 4 }),
      ).toBeUndefined();
    });
  });

  describe("steps", () => {
    it("doubles a note's written value", () => {
      expect(
        firstOf(Augmentation.steps([inTwoFour(0, "Sixteenth")]))?.notes.map(
          (note) => note.value,
        ),
      ).toEqual(["Eighth"]);
    });

    it("doubles a note's length", () => {
      expect(
        firstOf(Augmentation.steps([inTwoFour(0, "Sixteenth")]))?.notes.map(
          (note) => note.durationWholeNotes,
        ),
      ).toEqual([0.125]);
    });

    it("doubles the time at which a step begins", () => {
      expect(
        firstOf(Augmentation.steps([inTwoFour(0.5, "Eighth")]))?.timestamp,
      ).toEqual(1);
    });

    it("rewrites the meter", () => {
      expect(
        firstOf(Augmentation.steps([inTwoFour(0, "Eighth")]))?.timeSignature,
      ).toEqual({ beats: 4, beatType: 4 });
    });

    it("counts the beat of the new meter", () => {
      expect(
        firstOf(
          Augmentation.steps([
            inTime(3, 8, step(0, 0, [valued("Eighth", 0, "RightHand", 60)])),
          ]),
        )?.beatLength,
      ).toEqual(0.25);
    });

    it("doubles a rest's value", () => {
      expect(
        firstOf(
          Augmentation.steps([
            inTime(2, 4, resting(0, 0, [handRest("RightHand", "Eighth")])),
          ]),
        )?.rests.map((rest) => rest.value),
      ).toEqual(["Quarter"]);
    });

    it("refuses a whole note, which has no written double", () => {
      expect(Augmentation.steps([inTwoFour(0, "Whole")])).toBeUndefined();
    });

    it("refuses a meter it does not rewrite", () => {
      expect(
        Augmentation.steps([
          inTime(3, 4, step(0, 0, [valued("Eighth", 0, "RightHand", 60)])),
        ]),
      ).toBeUndefined();
    });
  });
});
