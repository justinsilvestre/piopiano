import { actions } from "#state/app/appAction.ts";
import { delay } from "#state/app/effect.ts";
import { lasting, note, step } from "#state/fixtures.ts";
import * as PieceAccompaniment from "#state/page/pieceAccompaniment.ts";

const options = { hands: "RightOnly", tempoPercent: 100 } as const;

/** A left-hand half note under two right-hand quarter notes, at 120 quarter notes a minute. */
const played = step(0, 0, [
  lasting(0.5, "LeftHand", 48),
  note("RightHand", 72),
]);
const rightHandOnly = step(1, 0.25, [note("RightHand", 74)]);
const passed = [played, rightHandOnly];

const next = step(2, 0.5, [note("LeftHand", 50)]);

describe("PieceAccompaniment.cursorMoves", () => {
  describe("when the other hand plays on while the practiced hand rests", () => {
    it("moves the cursor to each step the other hand reaches, and then to the next step to play, in time", () => {
      expect(PieceAccompaniment.cursorMoves(options, passed, next)).toEqual([
        delay(500, actions.pieceAccompanimentReached(1, 2)),
        delay(1000, actions.pieceAccompanimentReached(2, 2)),
      ]);
    });
  });

  describe("when the practiced hand plays the very next step", () => {
    it("moves nothing later", () => {
      expect(
        PieceAccompaniment.cursorMoves(options, [played], rightHandOnly),
      ).toEqual([]);
    });
  });
});

describe("PieceAccompaniment.cursorAfter", () => {
  describe("when the other hand plays on while the practiced hand rests", () => {
    it("is the step just played", () => {
      expect(PieceAccompaniment.cursorAfter(passed, next)).toBe(0);
    });
  });

  describe("when the practiced hand plays the very next step", () => {
    it("is that step", () => {
      expect(PieceAccompaniment.cursorAfter([played], rightHandOnly)).toBe(1);
    });
  });
});
