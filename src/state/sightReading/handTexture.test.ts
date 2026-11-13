import { range } from "#core/basics.ts";
import { lasting, note, step, valued } from "#state/fixtures.ts";
import type { Hand } from "#state/score/hand.ts";
import type { Note } from "#state/score/step.ts";
import * as HandTexture from "#state/sightReading/handTexture.ts";

function eighth(hand: Hand, midi: number): Note {
  return valued("Eighth", 0, hand, midi);
}

describe("SightReading.HandTexture", () => {
  describe("busiestHalfNote", () => {
    it("counts the strikes within the busiest half note's length", () => {
      expect(
        HandTexture.busiestHalfNote(
          ["RightHand"],
          [
            ...range(0, 3).map((position) =>
              step(position, position / 8, [eighth("RightHand", 60)]),
            ),
            step(3, 0.5, [note("RightHand", 60)]),
          ],
        ),
      ).toEqual(4);
    });

    it("slides across the barline", () => {
      expect(
        HandTexture.busiestHalfNote(
          ["RightHand"],
          range(0, 3).map((position) =>
            step(position, 0.75 + position / 8, [eighth("RightHand", 60)]),
          ),
        ),
      ).toEqual(4);
    });

    it("counts a chord as one strike", () => {
      expect(
        HandTexture.busiestHalfNote(
          ["RightHand"],
          [step(0, 0, [note("RightHand", 60), note("RightHand", 64)])],
        ),
      ).toEqual(1);
    });

    it("adds up the strikes of both hands", () => {
      expect(
        HandTexture.busiestHalfNote(
          ["RightHand", "LeftHand"],
          [step(0, 0, [note("RightHand", 60), note("LeftHand", 48)])],
        ),
      ).toEqual(2);
    });
  });

  describe("shortestValue", () => {
    it("gives the shortest written value the hand strikes", () => {
      expect(
        HandTexture.shortestValue("RightHand", [
          step(0, 0, [note("RightHand", 60)]),
          step(1, 0.25, [valued("ThirtySecond", 0, "RightHand", 62)]),
        ]),
      ).toBeCloseTo(0.03125, 6);
    });
  });

  describe("offBeatAlone", () => {
    it("counts a strike off the beat while the other hand is silent", () => {
      expect(
        HandTexture.offBeatAlone("RightHand", [
          step(0, 0, [eighth("LeftHand", 48)]),
          step(1, 0.125, [eighth("RightHand", 60)]),
        ]),
      ).toBeCloseTo(1, 6);
    });

    it("does not count a strike off the beat while the other hand holds a note", () => {
      expect(
        HandTexture.offBeatAlone("RightHand", [
          step(0, 0, [note("LeftHand", 48)]),
          step(1, 0.125, [eighth("RightHand", 60)]),
        ]),
      ).toBeCloseTo(0, 6);
    });

    it("does not count a strike on the beat while the other hand is silent", () => {
      expect(
        HandTexture.offBeatAlone("RightHand", [
          step(0, 0, [eighth("LeftHand", 48)]),
          step(1, 0.25, [eighth("RightHand", 60)]),
        ]),
      ).toBeCloseTo(0, 6);
    });
  });

  describe("movesWhileHolding", () => {
    it("counts a strike while the hand holds an earlier note", () => {
      expect(
        HandTexture.movesWhileHolding("RightHand", [
          step(0, 0, [lasting(0.5, "RightHand", 60)]),
          step(1, 0.25, [note("RightHand", 64)]),
        ]),
      ).toEqual(1);
    });

    it("does not count notes struck together", () => {
      expect(
        HandTexture.movesWhileHolding("RightHand", [
          step(0, 0, [note("RightHand", 60), note("RightHand", 64)]),
          step(1, 0.25, [note("RightHand", 65)]),
        ]),
      ).toEqual(0);
    });

    it("does not count a note held in the other hand", () => {
      expect(
        HandTexture.movesWhileHolding("RightHand", [
          step(0, 0, [lasting(0.5, "LeftHand", 48), note("RightHand", 60)]),
          step(1, 0.25, [note("RightHand", 64)]),
        ]),
      ).toEqual(0);
    });
  });
});
