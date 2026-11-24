import { describe, expect, it } from "vitest";
import {
  fifthsOf,
  nameOf,
  pitchClassOf,
  transposed,
} from "#state/harmonicAnalysis/engine/observations/pitch.ts";

describe("pitchClassOf", () => {
  it("raises a sharp by a half step", () => {
    expect(pitchClassOf({ letter: "F", alter: 1 })).toBe(6);
  });

  it("wraps C♭ round to B", () => {
    expect(pitchClassOf({ letter: "C", alter: -1 })).toBe(11);
  });
});

describe("transposed", () => {
  it("spells a major third above D as F♯", () => {
    expect(transposed({ letter: "D", alter: 0 }, 2, 4)).toEqual({
      letter: "F",
      alter: 1,
    });
  });

  it("spells a fifth below C as F", () => {
    expect(transposed({ letter: "C", alter: 0 }, -4, -7)).toEqual({
      letter: "F",
      alter: 0,
    });
  });
});

describe("nameOf", () => {
  it("writes a flat as ♭", () => {
    expect(nameOf({ letter: "B", alter: -1 })).toBe("B♭");
  });
});

describe("fifthsOf", () => {
  it("places C♯ seven fifths above C", () => {
    expect(fifthsOf({ letter: "C", alter: 1 })).toBe(7);
  });
});
