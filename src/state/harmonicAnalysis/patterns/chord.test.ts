import { describe, expect, it } from "vitest";
import {
  chordFit,
  chordId,
  chordsContaining,
  pitchClassesOf,
  symbolOf,
  wordsFor,
  wordsWithArticle,
} from "#state/harmonicAnalysis/patterns/chord.ts";
import {
  chord,
  spelled,
} from "#state/harmonicAnalysis/patterns/chordForTest.ts";

describe("chord", () => {
  it("builds a major triad from its root", () => {
    expect(pitchClassesOf(chord("C"))).toEqual([0, 4, 7]);
  });

  it("builds a minor triad", () => {
    expect(pitchClassesOf(chord("A", "Minor"))).toEqual([9, 0, 4]);
  });

  it("builds a diminished triad", () => {
    expect(pitchClassesOf(chord("B", "Diminished"))).toEqual([11, 2, 5]);
  });

  it("builds an augmented triad", () => {
    expect(pitchClassesOf(chord("C", "Augmented"))).toEqual([0, 4, 8]);
  });

  it("builds a major seventh chord", () => {
    expect(pitchClassesOf(chord("C", "MajorSeventh"))).toEqual([0, 4, 7, 11]);
  });

  it("builds a major-minor seventh chord", () => {
    expect(pitchClassesOf(chord("G", "DominantSeventh"))).toEqual([
      7, 11, 2, 5,
    ]);
  });

  it("builds a minor seventh chord", () => {
    expect(pitchClassesOf(chord("D", "MinorSeventh"))).toEqual([2, 5, 9, 0]);
  });

  it("builds a half-diminished seventh chord", () => {
    expect(pitchClassesOf(chord("F#", "HalfDiminishedSeventh"))).toEqual([
      6, 9, 0, 4,
    ]);
  });

  it("builds a diminished seventh chord", () => {
    expect(pitchClassesOf(chord("C#", "DiminishedSeventh"))).toEqual([
      1, 4, 7, 10,
    ]);
  });

  it("writes another member in the bass after a slash", () => {
    expect(symbolOf(chord("G"), spelled("D"))).toBe("G/D");
  });

  it("names a seventh chord in words by its root", () => {
    expect(wordsFor(chord("F#", "HalfDiminishedSeventh"))).toBe(
      "half-diminished seventh chord on F♯",
    );
  });

  it("finds every chord with a given note among its members", () => {
    expect(chordsContaining(spelled("E")).map(chordId)).toEqual(
      expect.arrayContaining(["C", "Am", "E", "A7", "F♯ø7"]),
    );
  });
});

describe("chordFit", () => {
  it("gives the share of the chord's members heard", () => {
    expect(chordFit(chord("C"), new Set([0, 4]))).toBeCloseTo(2 / 3);
  });
});

describe("wordsWithArticle", () => {
  it('says "an" before a root whose letter name begins with a vowel sound', () => {
    expect(
      ["F", "E", "A"].map((root) => wordsWithArticle(chord(root))),
    ).toEqual(["an F-major triad", "an E-major triad", "an A-major triad"]);
  });

  it('says "a" before any other root', () => {
    expect(wordsWithArticle(chord("C"))).toBe("a C-major triad");
  });

  it("goes by the first word where the root comes last", () => {
    expect(wordsWithArticle(chord("F#", "HalfDiminishedSeventh"))).toBe(
      "a half-diminished seventh chord on F♯",
    );
  });
});
