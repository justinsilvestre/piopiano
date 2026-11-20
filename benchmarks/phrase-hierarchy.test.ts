import { describe, expect, it } from "vitest";
import { lScoresOf } from "./l-measure";
import { framesOf, phraseTripleCountsOf, segmentsOf } from "./phrase-hierarchy";
import { phraseForTest, readingForTest } from "./phrase-test-readings";

/** Events a quarter note apart over eight measures of a whole note each. */
const ONSETS = Array.from({ length: 32 }, (_, index) => index / 4);
const SPANS = new Map(
  Array.from({ length: 8 }, (_, index) => [
    index + 1,
    { start: index, length: 1 },
  ]),
);

describe("framesOf", () => {
  it("cuts each measure into four frames", () => {
    expect(framesOf(new Map([[1, { start: 0, length: 0.75 }]]))).toEqual([
      0, 0.1875, 0.375, 0.5625,
    ]);
  });
});

describe("segmentsOf", () => {
  it("numbers each frame's segment by the bounds at or before it", () => {
    expect(segmentsOf([1, 2], [0, 1, 1.5, 2, 3])).toEqual([0, 1, 1, 2, 2]);
  });
});

describe("phraseTripleCountsOf", () => {
  it("scores 1 where the engine's best path has the expert's phrases", () => {
    const reading = readingForTest(
      [phraseForTest(0, 12), phraseForTest(16, 28)],
      { "phrase:0:12": 1, "phrase:16:28": 1 },
    );
    expect(
      lScoresOf(
        phraseTripleCountsOf(
          [
            { start: 0, end: 3 },
            { start: 4, end: 7 },
          ],
          reading,
          ONSETS,
          SPANS,
        ),
      ).f,
    ).toBe(1);
  });

  it("finds no triples of the engine's where its best path has no phrase", () => {
    expect(
      phraseTripleCountsOf(
        [{ start: 0, end: 3 }],
        readingForTest([phraseForTest(0, 12)]),
        ONSETS,
        SPANS,
      ).estimate,
    ).toBe(0);
  });
});
