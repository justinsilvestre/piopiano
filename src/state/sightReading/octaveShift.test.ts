import { note, shifted, step } from "#state/fixtures.ts";
import type { Step } from "#state/score/step.ts";
import * as OctaveShift from "#state/sightReading/octaveShift.ts";

describe("SightReading.OctaveShift", () => {
  describe("choose", () => {
    it("moves a right hand above the staff down an octave", () => {
      expect(
        OctaveShift.choose(
          OctaveShift.placementOf([
            step(0, 0, [note("RightHand", 84), note("RightHand", 79)]),
          ]),
        ),
      ).toEqual(["RightHand", -1]);
    });

    it("moves a left hand below the staff up an octave", () => {
      expect(
        OctaveShift.choose(
          OctaveShift.placementOf([
            step(0, 0, [note("LeftHand", 36), note("LeftHand", 41)]),
          ]),
        ),
      ).toEqual(["LeftHand", 1]);
    });

    it("leaves music off leger lines alone", () => {
      expect(
        OctaveShift.choose(
          OctaveShift.placementOf([
            step(0, 0, [note("RightHand", 67), note("LeftHand", 48)]),
          ]),
        ),
      ).toBeUndefined();
    });

    it("does not move a hand onto the other hand's notes", () => {
      expect(
        OctaveShift.choose(
          OctaveShift.placementOf([
            step(0, 0, [
              note("RightHand", 84),
              note("RightHand", 69),
              note("LeftHand", 57),
            ]),
          ]),
        ),
      ).toBeUndefined();
    });

    it("does not move a hand that an octave sign already moves", () => {
      expect(
        OctaveShift.choose(
          OctaveShift.placementOf([step(0, 0, [shifted(1, "RightHand", 96)])]),
        ),
      ).toBeUndefined();
    });

    it("does not move a hand that an octave would not take off leger lines", () => {
      expect(
        OctaveShift.choose(
          OctaveShift.placementOf([
            step(0, 0, [note("RightHand", 96), note("RightHand", 60)]),
          ]),
        ),
      ).toBeUndefined();
    });
  });

  describe("combine", () => {
    it("gives the placement of all the steps from the placements of each", () => {
      expect(
        OctaveShift.combine(
          spread.map((each) => OctaveShift.placementOf([each])),
        ),
      ).toEqual(OctaveShift.placementOf(spread));
    });
  });

  describe("steps", () => {
    it("moves only the given hand's notes", () => {
      expect(
        OctaveShift.steps("RightHand", -1, [
          step(0, 0, [note("RightHand", 84), note("LeftHand", 48)]),
        ]).flatMap((each) => each.notes.map((eachNote) => eachNote.midi)),
      ).toEqual([72, 48]);
    });
  });
});

/** Steps whose hands reach leger lines, change clef, and come under an octave sign at different times. */
const spread: Step[] = [
  step(0, 0, [note("RightHand", 84), note("LeftHand", 48)]),
  step(1, 0.25, [note("RightHand", 67), note("LeftHand", 36)]),
  step(2, 0.5, [shifted(1, "RightHand", 96)]),
  {
    ...step(3, 0.75, [note("LeftHand", 55)]),
    clefs: { upper: "Treble", lower: "Treble" },
  },
];
