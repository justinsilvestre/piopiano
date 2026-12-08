import { describe, expect, it } from "vitest";
import { revealedMeasureNumber } from "#web/score-reveal-measure.ts";

describe("revealedMeasureNumber", () => {
  it("reads the measure number before the serial", () => {
    expect(revealedMeasureNumber("12@3")).toBe(12);
  });

  it("reads a measure number without a serial", () => {
    expect(revealedMeasureNumber("5")).toBe(5);
  });

  it("reads nothing from an empty value", () => {
    expect(revealedMeasureNumber("")).toBeUndefined();
  });

  it("reads nothing from a value that is not a measure number", () => {
    expect(revealedMeasureNumber("x@1")).toBeUndefined();
  });
});
