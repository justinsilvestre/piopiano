import { describe, expect, it } from "vitest";
import {
  revealedExtent,
  revealedMeasureNumber,
  stuckHeaderBottom,
  uncoveredArea,
} from "#web/score-reveal-measure.ts";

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

describe("revealedExtent", () => {
  it("takes in room for the count of mistakes above the measure", () => {
    expect(revealedExtent({ top: 100, bottom: 200 }).top).toBeLessThan(100);
  });
});

describe("uncoveredArea", () => {
  it("ends at the highest sticky footer, such as a run's summary above the dock", () => {
    expect(uncoveredArea([50], [700, 520], 900).bottom).toBe(520);
  });

  it("starts below the sticky header", () => {
    expect(uncoveredArea([50], [700], 900).top).toBe(50);
  });

  it("covers the whole window without sticky elements", () => {
    expect(uncoveredArea([], [], 900)).toEqual({ top: 0, bottom: 900 });
  });
});

describe("stuckHeaderBottom", () => {
  it("gives where a header that has not stuck yet will end once it sticks", () => {
    expect(stuckHeaderBottom({ bottom: 190, height: 50 }, 0)).toBe(50);
  });

  it("gives the bottom of a header that has stuck", () => {
    expect(stuckHeaderBottom({ bottom: 50, height: 50 }, 0)).toBe(50);
  });
});
