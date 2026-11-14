import { describe, expect, it } from "vitest";
import {
  cadenceFit,
  isAuthenticArrival,
  isHalfCadenceGoal,
  isPerfect,
} from "#state/harmonicAnalysis/patterns/cadence.ts";
import { chord, key } from "#state/harmonicAnalysis/patterns/chordForTest.ts";
import { numeralOf } from "#state/harmonicAnalysis/patterns/numeral.ts";

const inC = key("C");
const dominant = numeralOf(chord("G"), inC, 0);
const tonic = numeralOf(chord("C"), inC, 0);
const subdominant = numeralOf(chord("F"), inC, 0);

describe("isAuthenticArrival", () => {
  it("holds for V to I", () => {
    expect(isAuthenticArrival(dominant, tonic)).toBe(true);
  });

  it("does not hold for IV to I", () => {
    expect(isAuthenticArrival(subdominant, tonic)).toBe(false);
  });
});

describe("isHalfCadenceGoal", () => {
  it("holds for the major triad on the fifth degree", () => {
    expect(isHalfCadenceGoal(chord("G"), dominant)).toBe(true);
  });

  it("does not hold for the tonic", () => {
    expect(isHalfCadenceGoal(chord("C"), tonic)).toBe(false);
  });
});

describe("isPerfect", () => {
  it("holds for root-position chords with the tonic on top", () => {
    expect(isPerfect(0, 0, 0, inC)).toBe(true);
  });

  it("does not hold with the third of the tonic on top", () => {
    expect(isPerfect(0, 0, 4, inC)).toBe(false);
  });

  it("does not hold with the dominant inverted", () => {
    expect(isPerfect(1, 0, 0, inC)).toBe(false);
  });
});

describe("cadenceFit", () => {
  it("counts an authentic cadence's two chords as two of its three conditions", () => {
    expect(cadenceFit("Authentic")).toBeCloseTo(2 / 3);
  });

  it("counts a half cadence's goal chord as one of its two conditions", () => {
    expect(cadenceFit("Half")).toBe(1 / 2);
  });
});
