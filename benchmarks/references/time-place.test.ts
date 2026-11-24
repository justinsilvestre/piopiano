import { describe, expect, it } from "vitest";
import type { MeasureSpan } from "./place-labels";
import { placeOf } from "./time-place";

const SPANS = new Map<number, MeasureSpan>([
  [0, { start: -0.75, length: 1 }],
  [1, { start: 0.25, length: 1 }],
]);

describe("placeOf", () => {
  it("names the measure and the beat a time falls on", () => {
    expect(placeOf(0.75, SPANS, 0.25)).toBe("m1 b3");
  });

  it("counts a pickup's beats from its measure's end", () => {
    expect(placeOf(0, SPANS, 0.25)).toBe("m0 b4");
  });

  it("writes a beat between beats with its fraction", () => {
    expect(placeOf(0.375, SPANS, 0.25)).toBe("m1 b1.5");
  });
});
