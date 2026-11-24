import { describe, expect, it } from "vitest";
import { overlapOf } from "./phrase-overlaps";
import { phraseForTest, readingForTest } from "./phrase-test-readings";

/** Events a quarter note apart, in measures of a whole note. */
const LOOK = {
  onsets: Array.from({ length: 33 }, (_, index) => index / 4),
  beatAt: () => 0.25,
};

/** The expert's second phrase begins on the goal of the first, the downbeat of measure 4. */
const BOUNDS = { start: 3, goalBefore: 3 };

/** The engine's first phrase has its goal on the downbeat of measure 4, and its next phrase begins on that goal. */
const elided = readingForTest([phraseForTest(0, 12), phraseForTest(12, 28)]);

/** The engine's next phrase begins where its first one ends, after the goal. */
const after = readingForTest([phraseForTest(0, 12), phraseForTest(16, 28)]);

describe("overlapOf", () => {
  it("finds a phrase begun on the goal in hindsight", () => {
    expect(
      overlapOf(BOUNDS, { soon: after, last: elided }, LOOK).startInHindsight,
    ).toBe(true);
  });

  it("finds a phrase begun on the goal at the time", () => {
    expect(
      overlapOf(BOUNDS, { soon: elided, last: after }, LOOK).startAtTheTime,
    ).toBe(true);
  });

  it("finds a phrase begun after the goal instead", () => {
    expect(
      overlapOf(BOUNDS, { soon: after, last: after }, LOOK)
        .afterGoalInHindsight,
    ).toBe(true);
  });

  it("does not count a phrase begun after the goal where another begins on it", () => {
    expect(
      overlapOf(
        BOUNDS,
        {
          soon: undefined,
          last: readingForTest([
            phraseForTest(0, 12),
            phraseForTest(12, 28),
            phraseForTest(16, 28),
          ]),
        },
        LOOK,
      ).afterGoalInHindsight,
    ).toBe(false);
  });
});
