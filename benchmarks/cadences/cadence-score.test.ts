import { describe, expect, it } from "vitest";
import { bar, measuresOf, stepsOf } from "#state/measureFixtures.ts";
import { readRomanText } from "../references/read-roman-text";
import { passageOf } from "../references/reference-passage";
import { minutesOf, scoreFactsOf } from "./cadence-score";

const C_MAJOR = { tonic: { letter: "C", alter: 0 }, mode: "Major" } as const;

const passage = () => {
  const bars = [bar([[0, [48, 64]]]), bar([[0, [48, 60]]])];
  return passageOf(
    { steps: stepsOf(bars), measures: measuresOf(bars) },
    { last: undefined, count: undefined, hasMeasureZero: false },
  );
};

const facts = () => scoreFactsOf(passage(), readRomanText("m1 C: I"));

describe("scoreFactsOf", () => {
  it("finds the tonic on top", () => {
    expect(facts().isTonicOnTop(1, C_MAJOR)).toBe(true);
  });

  it("finds another note on top", () => {
    expect(facts().isTonicOnTop(0, C_MAJOR)).toBe(false);
  });

  it("counts beats as the analysis's time signature does", () => {
    expect(facts().beatLengthAt(1)).toBe(0.25);
  });
});

describe("minutesOf", () => {
  it("counts two measures of four quarter notes at 120 as four seconds", () => {
    expect(minutesOf(passage()) * 60).toBeCloseTo(4);
  });
});
