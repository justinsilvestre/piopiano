import { describe, expect, it } from "vitest";
import type { Key } from "#state/harmonicAnalysis/patterns/key.ts";
import {
  alterationOf,
  isMinorSixthDegree,
  scaleDegreeOf,
} from "#state/harmonicAnalysis/patterns/scaleDegree.ts";

const cMajor: Key = { tonic: { letter: "C", alter: 0 }, mode: "Major" };
const cMinor: Key = { tonic: { letter: "C", alter: 0 }, mode: "Minor" };
const eFlatMajor: Key = { tonic: { letter: "E", alter: -1 }, mode: "Major" };

describe("scaleDegreeOf", () => {
  it("counts the tonic as the first degree", () => {
    expect(scaleDegreeOf(cMajor, { letter: "C", alter: 0 })).toBe(1);
  });

  it("counts by letter from the tonic, whatever the accidental", () => {
    expect(scaleDegreeOf(eFlatMajor, { letter: "A", alter: 0 })).toBe(4);
  });

  it("counts a flattened sixth as the sixth degree", () => {
    expect(scaleDegreeOf(cMajor, { letter: "A", alter: -1 })).toBe(6);
  });
});

describe("alterationOf", () => {
  it("gives nothing for a note of a major scale", () => {
    expect(alterationOf(eFlatMajor, { letter: "A", alter: -1 })).toBe(0);
  });

  it("gives a half step up for a note raised against the scale", () => {
    expect(alterationOf(cMajor, { letter: "F", alter: 1 })).toBe(1);
  });

  it("gives a half step down for a note lowered against the scale", () => {
    expect(alterationOf(cMajor, { letter: "B", alter: -1 })).toBe(-1);
  });

  it("gives a half step up for a natural above a key's flat", () => {
    expect(alterationOf(eFlatMajor, { letter: "A", alter: 0 })).toBe(1);
  });

  it("gives nothing for the natural sixth degree of a minor key", () => {
    expect(alterationOf(cMinor, { letter: "A", alter: -1 })).toBe(0);
  });

  it("gives nothing for the raised seventh degree of a minor key", () => {
    expect(alterationOf(cMinor, { letter: "B", alter: 0 })).toBe(0);
  });

  it("gives nothing for the raised sixth degree of a minor key", () => {
    expect(alterationOf(cMinor, { letter: "A", alter: 0 })).toBe(0);
  });

  it("gives a half step up for the raised fourth degree of a minor key", () => {
    expect(alterationOf(cMinor, { letter: "F", alter: 1 })).toBe(1);
  });

  it("gives a half step down for the lowered second degree of a minor key", () => {
    expect(alterationOf(cMinor, { letter: "D", alter: -1 })).toBe(-1);
  });
});

describe("isMinorSixthDegree", () => {
  it("holds for the lowered sixth degree of a major key", () => {
    expect(isMinorSixthDegree(cMajor, { letter: "A", alter: -1 })).toBe(true);
  });

  it("holds for the sixth degree of a minor key", () => {
    expect(isMinorSixthDegree(cMinor, { letter: "A", alter: -1 })).toBe(true);
  });

  it("does not hold for the sixth degree of a major key", () => {
    expect(isMinorSixthDegree(cMajor, { letter: "A", alter: 0 })).toBe(false);
  });

  it("does not hold for the raised fifth degree, spelled on another letter", () => {
    expect(isMinorSixthDegree(cMajor, { letter: "G", alter: 1 })).toBe(false);
  });
});
