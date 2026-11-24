import { describe, expect, it } from "vitest";
import { marksPlaced } from "#state/page/harmonicAnalysis/markPlaces.ts";
import type { Mark } from "#state/page/harmonicAnalysis/marks.ts";

/** A mark where a reading may begin instead, at the given time. */
function markAt(time: number): Mark {
  return {
    id: `from-${time}`,
    time,
    likelihood: 0.6,
    standing: "Live",
    rank: "Behind",
    sentence: "This phrase may begin here instead.",
    sentenceEarlier: "This phrase may begin earlier instead.",
    emphasis: "Plain",
  };
}

const bar = { start: 4, end: 8, row: 0 };
const before = { start: 1, end: 3.9, row: 0 };

describe("marksPlaced", () => {
  it("draws a mark inside its bar where its beginning is", () => {
    expect(marksPlaced([markAt(5)], bar, [before])[0]?.drawnAt).toBe(5);
  });

  describe("for a beginning before the bar over a free stretch of its line", () => {
    it("draws the mark where that beginning is", () => {
      expect(marksPlaced([markAt(3.95)], bar, [before])[0]?.drawnAt).toBe(3.95);
    });

    it("reaches on to the bar's start", () => {
      expect(marksPlaced([markAt(3.95)], bar, [before])[0]?.reachesTo).toBe(4);
    });
  });

  describe("for a beginning that lies under another bar of the line", () => {
    it("draws the mark at its own bar's start", () => {
      expect(marksPlaced([markAt(2)], bar, [before])[0]?.drawnAt).toBe(4);
    });

    it("says that the bar may begin earlier", () => {
      expect(marksPlaced([markAt(2)], bar, [before])[0]?.sentence).toBe(
        "This phrase may begin earlier instead.",
      );
    });

    it("counts the marks drawn there before it", () => {
      expect(
        marksPlaced([markAt(1.5), markAt(2)], bar, [before])[1]?.earlierIndex,
      ).toBe(1);
    });
  });

  it("leaves a mark before the bar free where the other bar lies in another row", () => {
    expect(
      marksPlaced([markAt(2)], bar, [{ ...before, row: 1 }])[0]?.drawnAt,
    ).toBe(2);
  });
});
