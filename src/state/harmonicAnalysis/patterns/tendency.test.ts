import { describe, expect, it } from "vitest";
import { chord, key } from "#state/harmonicAnalysis/patterns/chordForTest.ts";
import {
  dominantExpectation,
  leadingToneExpectation,
  leadingToneOf,
  seventhExpectation,
} from "#state/harmonicAnalysis/patterns/tendency.ts";

const C_MAJOR = key("C");
const A_MINOR = key("A", "Minor");

describe("leadingToneOf", () => {
  it("is a half step below the tonic", () => {
    expect(leadingToneOf(C_MAJOR)).toBe(11);
  });
});

describe("leadingToneExpectation", () => {
  const rising = (before: number | undefined, note: number) =>
    leadingToneExpectation(C_MAJOR, { before, note });

  it("expects nothing of a note other than the leading tone", () => {
    expect(rising(74, 72)).toBeUndefined();
  });

  it("projects the tonic a half step above", () => {
    expect(rising(74, 71)?.projected).toEqual([72]);
  });

  it("is met by the tonic a half step above", () => {
    expect(rising(74, 71)?.isMetBy(72)).toBe(true);
  });

  it("is unmet by a leap away", () => {
    expect(rising(74, 71)?.isMetBy(67)).toBe(false);
  });

  it("is released by a line falling stepwise from the tonic", () => {
    expect(rising(72, 71)?.isMetBy(69)).toBeUndefined();
  });
});

describe("seventhExpectation", () => {
  it("projects the steps below", () => {
    expect(seventhExpectation(65).projected).toEqual([64, 63]);
  });

  it("is met by a step down", () => {
    expect(seventhExpectation(65).isMetBy(64)).toBe(true);
  });

  it("is met by the same note again", () => {
    expect(seventhExpectation(65).isMetBy(65)).toBe(true);
  });

  it("is unmet by a step up", () => {
    expect(seventhExpectation(65).isMetBy(67)).toBe(false);
  });
});

describe("dominantExpectation", () => {
  it("projects the tonic triad from V", () => {
    expect(dominantExpectation(chord("G"), C_MAJOR)?.projected).toEqual([
      chord("C"),
    ]);
  });

  it("projects the minor tonic from V in a minor key", () => {
    expect(
      dominantExpectation(chord("E", "DominantSeventh"), A_MINOR)?.projected,
    ).toEqual([chord("A", "Minor")]);
  });

  it("projects the triad an applied dominant leads to", () => {
    expect(dominantExpectation(chord("D"), C_MAJOR)?.projected).toEqual([
      chord("G"),
    ]);
  });

  it("expects nothing of the tonic triad, though it lies a fifth above IV", () => {
    expect(dominantExpectation(chord("C"), C_MAJOR)).toBeUndefined();
  });

  it("expects nothing of a minor triad", () => {
    expect(dominantExpectation(chord("D", "Minor"), C_MAJOR)).toBeUndefined();
  });

  it("is met by a chord on the projected root, whatever its quality", () => {
    expect(
      dominantExpectation(chord("G"), C_MAJOR)?.isMetBy(
        chord("C", "MajorSeventh"),
      ),
    ).toBe(true);
  });

  it("is unmet by a deceptive move to vi", () => {
    expect(
      dominantExpectation(chord("G"), C_MAJOR)?.isMetBy(chord("A", "Minor")),
    ).toBe(false);
  });
});
