import { modBy, range } from "#core/basics.ts";
import { note, step } from "#state/fixtures.ts";
import * as PieceKeys from "#state/page/pieceKeys.ts";
import type { Key, Letter } from "#state/score/key.ts";
import * as KeyFinding from "#state/score/keyFinding.ts";
import type { Mode } from "#state/score/keySignature.ts";
import * as Step from "#state/score/step.ts";

function key(letter: Letter, alteration: number, mode: Mode): Key {
  return { tonic: { letter, alteration }, mode };
}

const steps = range(0, 15).map((index) =>
  step(index, index * 0.25, [note("RightHand", 60 + modBy(12, index * 7))]),
);

describe("PieceKeys", () => {
  describe("ofRange", () => {
    it("gives the key of a remembered range as worked out from its measures", () => {
      expect(
        PieceKeys.ofRange(steps, [2, 3], PieceKeys.workOut(steps, [[2, 3]])),
      ).toEqual(KeyFinding.ofSteps(Step.inSectionOnce(2, 3, steps)));
    });

    it("works out the key of a range it has not remembered", () => {
      expect(PieceKeys.ofRange(steps, [1, 2], PieceKeys.empty)).toEqual(
        KeyFinding.ofSteps(Step.inSectionOnce(1, 2, steps)),
      );
    });
  });

  describe("ofPiece", () => {
    it("gives the key worked out for the whole piece", () => {
      expect(PieceKeys.ofPiece(PieceKeys.workOut(steps, []))).toEqual(
        KeyFinding.ofPiece(steps),
      );
    });
  });

  describe("isKeyChange", () => {
    it("is true for a section in another key", () => {
      expect(
        PieceKeys.isKeyChange(key("G", 0, "Major"), key("E", 0, "Minor")),
      ).toBe(true);
    });

    it("is false for a section in the piece's key", () => {
      expect(
        PieceKeys.isKeyChange(key("G", 0, "Major"), key("G", 0, "Major")),
      ).toBe(false);
    });

    it("is false for the same key spelled another way", () => {
      expect(
        PieceKeys.isKeyChange(key("F", 1, "Major"), key("G", -1, "Major")),
      ).toBe(false);
    });

    it("is false when the piece has no key", () => {
      expect(PieceKeys.isKeyChange(undefined, key("E", 0, "Minor"))).toBe(
        false,
      );
    });

    it("is false when the section has no key", () => {
      expect(PieceKeys.isKeyChange(key("G", 0, "Major"), undefined)).toBe(
        false,
      );
    });
  });
});
