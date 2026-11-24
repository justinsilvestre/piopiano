import { describe, expect, it } from "vitest";
import {
  beatLengthOf,
  metricWeight,
} from "#state/harmonicAnalysis/engine/observations/metricWeight.ts";

const common = { beats: 4, beatType: 4 };
const sixEight = { beats: 6, beatType: 8 };
const waltz = { beats: 3, beatType: 4 };

describe("metricWeight", () => {
  describe("in 4/4", () => {
    it("weighs the downbeat most", () => {
      expect(metricWeight(0, common)).toBe(5);
    });

    it("weighs beat 3 above beat 2", () => {
      expect(metricWeight(0.5, common)).toBeGreaterThan(
        metricWeight(0.25, common),
      );
    });

    it("weighs an eighth note between beats below a beat", () => {
      expect(metricWeight(0.375, common)).toBeLessThan(
        metricWeight(0.25, common),
      );
    });
  });

  describe("in 3/4", () => {
    it("weighs beats 2 and 3 alike", () => {
      expect(metricWeight(0.25, waltz)).toBe(metricWeight(0.5, waltz));
    });
  });

  describe("in 6/8", () => {
    it("weighs the second dotted beat above the eighth note before it", () => {
      expect(metricWeight(0.375, sixEight)).toBeGreaterThan(
        metricWeight(0.25, sixEight),
      );
    });
  });
});

describe("beatLengthOf", () => {
  it("counts dotted quarter notes in 6/8", () => {
    expect(beatLengthOf(sixEight)).toBe(0.375);
  });
});
