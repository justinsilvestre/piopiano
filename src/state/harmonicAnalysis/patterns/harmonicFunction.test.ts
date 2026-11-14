import { describe, expect, it } from "vitest";
import type { Chord } from "#state/harmonicAnalysis/patterns/chord.ts";
import { functionOf } from "#state/harmonicAnalysis/patterns/harmonicFunction.ts";
import { numeralOf } from "#state/harmonicAnalysis/patterns/numeral.ts";

const C_MAJOR = { tonic: { letter: "C", alter: 0 }, mode: "Major" } as const;

function functionIn(root: string, quality: Chord["quality"], bassMember = 0) {
  const chord: Chord = { root: { letter: root, alter: 0 }, quality };
  const numeral = numeralOf(chord, C_MAJOR, bassMember);
  return numeral === undefined
    ? undefined
    : functionOf(numeral, chord, bassMember);
}

describe("functionOf", () => {
  it("gives the tonic triad tonic function", () => {
    expect(functionIn("C", "Major")).toBe("Tonic");
  });

  it("gives the tonic triad in first inversion tonic function", () => {
    expect(functionIn("C", "Major", 1)).toBe("Tonic");
  });

  it("gives the tonic triad in second inversion no function", () => {
    expect(functionIn("C", "Major", 2)).toBeUndefined();
  });

  it("gives the tonic seventh chord no function", () => {
    expect(functionIn("C", "MajorSeventh")).toBeUndefined();
  });

  it("gives V⁷ dominant function", () => {
    expect(functionIn("G", "DominantSeventh", 3)).toBe("Dominant");
  });

  it("gives vii° dominant function", () => {
    expect(functionIn("B", "Diminished", 1)).toBe("Dominant");
  });

  it("gives ii⁶ subdominant function", () => {
    expect(functionIn("D", "Minor", 1)).toBe("Subdominant");
  });

  it("gives IV subdominant function", () => {
    expect(functionIn("F", "Major")).toBe("Subdominant");
  });

  it("gives vi no function yet", () => {
    expect(functionIn("A", "Minor")).toBeUndefined();
  });
});
