import { lasting, note, step } from "#state/fixtures.ts";
import type { Hand } from "#state/score/hand.ts";
import type { Step } from "#state/score/step.ts";
import * as Melody from "#state/sightReading/melody.ts";

describe("SightReading.Melody", () => {
  describe("stepwiseShare", () => {
    it("gives the share of moves that go by step", () => {
      expect(
        Melody.stepwiseShare(
          "RightHand",
          quarters("RightHand", [60, 62, 64, 67, 65]),
        ),
      ).toBeCloseTo(0.75, 6);
    });

    it("leaves repeated notes out", () => {
      expect(
        Melody.stepwiseShare(
          "RightHand",
          quarters("RightHand", [60, 60, 62, 62]),
        ),
      ).toBeCloseTo(1, 6);
    });

    it("follows the lowest notes of the left hand", () => {
      expect(
        Melody.stepwiseShare("LeftHand", [
          step(0, 0, [note("LeftHand", 48), note("LeftHand", 55)]),
          step(1, 0.25, [note("LeftHand", 50), note("LeftHand", 59)]),
        ]),
      ).toBeCloseTo(1, 6);
    });

    it("takes a figure around a pedal note as leaping", () => {
      expect(
        Melody.stepwiseShare(
          "LeftHand",
          quarters("LeftHand", [53, 57, 55, 57, 53, 57]),
        ),
      ).toBeCloseTo(0.4, 6);
    });
  });

  describe("commonestFigure", () => {
    it("counts the measures that play one figure moved to other pitches", () => {
      expect(
        Melody.commonestFigure(
          "LeftHand",
          quarters(
            "LeftHand",
            [53, 57, 60, 57, 55, 58, 62, 58, 53, 57, 60, 57, 48, 52, 55, 52],
          ),
        ),
      ).toEqual(4);
    });

    it("tells figures with different rhythms apart", () => {
      expect(
        Melody.commonestFigure("RightHand", [
          ...quarters("RightHand", [60, 62, 64, 65]),
          step(4, 1, [lasting(0.5, "RightHand", 62)]),
          step(6, 1.5, [lasting(0.5, "RightHand", 64)]),
        ]),
      ).toEqual(1);
    });
  });

  describe("melodyHand", () => {
    it("takes the left hand to carry the melody when it moves by step under a right-hand figure", () => {
      expect(Melody.melodyHand(hand(0.1, 4), hand(0.8, 4))).toEqual("LeftHand");
    });

    it("takes the right hand to carry the melody when both hands move by step", () => {
      expect(Melody.melodyHand(hand(0.8, 4), hand(0.8, 4))).toEqual(
        "RightHand",
      );
    });

    it("takes a right hand that leaps now and then to carry the melody", () => {
      expect(Melody.melodyHand(hand(0.3, 4), hand(0.8, 4))).toEqual(
        "RightHand",
      );
    });

    it("takes the right hand to carry the melody when it holds a note while the left hand moves", () => {
      expect(Melody.melodyHand(hand(0, 0.5), hand(0.8, 3))).toEqual(
        "RightHand",
      );
    });
  });

  describe("handsToReadAlone", () => {
    it("gives only the right hand over a bass line", () => {
      expect(Melody.handsToReadAlone(hand(0.8, 4), hand(0.3, 2))).toEqual([
        "RightHand",
      ]);
    });

    it("gives both hands when the left hand plays a tune of its own under a moving melody", () => {
      expect(Melody.handsToReadAlone(hand(0.8, 4), hand(0.9, 3))).toEqual([
        "RightHand",
        "LeftHand",
      ]);
    });

    it("gives only the right hand when it holds notes while the left hand moves by step", () => {
      expect(Melody.handsToReadAlone(hand(0.8, 1), hand(0.9, 3))).toEqual([
        "RightHand",
      ]);
    });

    it("gives only the left hand under a right-hand figure", () => {
      expect(Melody.handsToReadAlone(hand(0.1, 4), hand(0.9, 3))).toEqual([
        "LeftHand",
      ]);
    });
  });
});

/** Quarter notes for one hand, four to a measure. */
function quarters(given: Hand, midis: readonly number[]): Step[] {
  return midis.map((midi, position) =>
    step(position, position * 0.25, [note(given, midi)]),
  );
}

function hand(stepwiseShare: number, notesPerMeasure: number) {
  return { stepwiseShare, notesPerMeasure };
}
