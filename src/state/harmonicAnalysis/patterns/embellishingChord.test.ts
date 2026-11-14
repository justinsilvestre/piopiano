import { describe, expect, it } from "vitest";
import type { Quality } from "#state/harmonicAnalysis/patterns/chord.ts";
import { chord, key } from "#state/harmonicAnalysis/patterns/chordForTest.ts";
import {
  isDominantOverSecondDegree,
  roleOfBass,
} from "#state/harmonicAnalysis/patterns/embellishingChord.ts";
import { numeralOf } from "#state/harmonicAnalysis/patterns/numeral.ts";

const inC = key("C");

function isOverSecondDegree(
  root: string,
  quality: Quality,
  bassMember: number,
) {
  const each = chord(root, quality);
  const numeral = numeralOf(each, inC, bassMember);
  return (
    numeral !== undefined &&
    isDominantOverSecondDegree(each, numeral, bassMember)
  );
}

describe("isDominantOverSecondDegree", () => {
  it("holds for V⁴₃", () => {
    expect(isOverSecondDegree("G", "DominantSeventh", 2)).toBe(true);
  });

  it("holds for vii°⁶", () => {
    expect(isOverSecondDegree("B", "Diminished", 1)).toBe(true);
  });

  it("does not hold for V⁶₅", () => {
    expect(isOverSecondDegree("G", "DominantSeventh", 1)).toBe(false);
  });
});

describe("roleOfBass", () => {
  it("calls a bass stepping on in one direction passing", () => {
    expect(roleOfBass(48, 50, 52)).toBe("Passing");
  });

  it("calls a bass stepping away and back neighbor", () => {
    expect(roleOfBass(48, 50, 48)).toBe("Neighbor");
  });

  it("gives no role where the bass leaps", () => {
    expect(roleOfBass(48, 50, 43)).toBeUndefined();
  });
});
