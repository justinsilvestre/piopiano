import { describe, expect, it } from "vitest";
import { countedBeatLength } from "#web/countedBeatLength.ts";

describe("countedBeatLength", () => {
  it("is a quarter note in 4/4", () => {
    expect(countedBeatLength(4, 4)).toBe(0.25);
  });

  it("is a quarter note in 3/4", () => {
    expect(countedBeatLength(3, 4)).toBe(0.25);
  });

  it("is an eighth note in 3/8", () => {
    expect(countedBeatLength(3, 8)).toBe(0.125);
  });

  it("is an eighth note in 5/8", () => {
    expect(countedBeatLength(5, 8)).toBe(0.125);
  });

  it("is a dotted quarter note in 6/8", () => {
    expect(countedBeatLength(6, 8)).toBe(0.375);
  });

  it("is a dotted quarter note in 9/8", () => {
    expect(countedBeatLength(9, 8)).toBe(0.375);
  });

  it("is a dotted quarter note in 12/8", () => {
    expect(countedBeatLength(12, 8)).toBe(0.375);
  });
});
