import { describe, expect, it } from "vitest";
import { chord, key } from "#state/harmonicAnalysis/engine/contextForTest.ts";
import {
  closelyRelated,
  hasSignature,
  isDiatonic,
  isInScale,
  keyId,
} from "#state/harmonicAnalysis/patterns/key.ts";

describe("key", () => {
  it("leaves F♯ out of C major's scale", () => {
    expect(isInScale(key("C"), 6)).toBe(false);
  });

  it("counts the raised seventh in a minor key's scale", () => {
    expect(isInScale(key("A", "Minor"), 8)).toBe(true);
  });

  it("gives A minor the signature of C major", () => {
    expect(
      hasSignature(key("A", "Minor"), { fifths: 0, mode: undefined }),
    ).toBe(true);
  });

  it("counts D major as a chord of G major", () => {
    expect(isDiatonic(chord("D"), key("G"))).toBe(true);
  });

  it("does not count D major as a chord of C major", () => {
    expect(isDiatonic(chord("D"), key("C"))).toBe(false);
  });

  it("finds the keys one sharp or flat away, in both modes", () => {
    expect(closelyRelated(key("C")).map(keyId).sort()).toEqual([
      "Am",
      "Dm",
      "Em",
      "F",
      "G",
    ]);
  });
});
