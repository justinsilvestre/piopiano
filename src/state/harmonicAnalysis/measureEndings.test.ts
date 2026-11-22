import { describe, expect, it } from "vitest";
import { measuresWithEndings } from "#state/harmonicAnalysis/measureEndings.ts";

const measures = [
  { number: 23, start: 0, length: 1 },
  { number: 24, start: 1, length: 1 },
  { number: 25, start: 2, length: 1 },
];

/** Steps on each beat of the measures, written in the score's measures 22, 24 and 25: the score's measure 23 is not played. */
const stepsSkippingOne = [0, 0.5, 1, 1.5, 2, 2.5].map((timestamp) => ({
  timestamp,
  measureIndex: [22, 24, 25][Math.floor(timestamp)] ?? 0,
}));

describe("measuresWithEndings", () => {
  describe("where the passage skips a measure of the score", () => {
    const found = measuresWithEndings(measures, stepsSkippingOne);

    it("names the measure played after it as a second ending", () => {
      expect(found.measures[1]).toEqual({
        number: 24,
        start: 1,
        length: 1,
        name: "24b",
      });
    });

    it("names the measure skipped as a first ending, before the second", () => {
      expect(found.unplayed).toEqual([{ name: "24a", before: 1 }]);
    });

    it("leaves the other measures unnamed", () => {
      expect(found.measures[2]).toEqual(measures[2]);
    });
  });

  it("finds no endings where the passage plays every measure of the score", () => {
    const steps = [0, 1, 2].map((timestamp) => ({
      timestamp,
      measureIndex: 22 + timestamp,
    }));
    expect(measuresWithEndings(measures, steps).unplayed).toEqual([]);
  });
});
