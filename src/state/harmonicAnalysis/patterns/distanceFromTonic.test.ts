import { describe, expect, it } from "vitest";
import { chord, key } from "#state/harmonicAnalysis/patterns/chordForTest.ts";
import { distanceFromTonic } from "#state/harmonicAnalysis/patterns/distanceFromTonic.ts";

describe("distanceFromTonic", () => {
  describe("in C major", () => {
    it("gives the tonic triad 0", () => {
      expect(distanceFromTonic(chord("C"), key("C"))).toBe(0);
    });

    it("gives the dominant 5", () => {
      expect(distanceFromTonic(chord("G"), key("C"))).toBe(5);
    });

    it("gives the mediant 7", () => {
      expect(distanceFromTonic(chord("E", "Minor"), key("C"))).toBe(7);
    });

    it("measures the leading-tone triad as the dominant", () => {
      expect(distanceFromTonic(chord("B", "Diminished"), key("C"))).toBe(5);
    });

    it("measures the leading-tone seventh chord as the dominant", () => {
      expect(
        distanceFromTonic(chord("B", "HalfDiminishedSeventh"), key("C")),
      ).toBe(5);
    });

    it("gives the dominant of the dominant the dominant's distance twice over", () => {
      expect(distanceFromTonic(chord("D", "DominantSeventh"), key("C"))).toBe(
        10,
      );
    });

    it("measures the leading-tone chord of the dominant as the dominant of the dominant", () => {
      expect(
        distanceFromTonic(chord("F#", "HalfDiminishedSeventh"), key("C")),
      ).toBe(10);
    });

    it("gives a chord with no place in the key more than any chord of the scale", () => {
      expect(distanceFromTonic(chord("B", "Minor"), key("C"))).toBeGreaterThan(
        8,
      );
    });
  });

  it("gives the dominant of a minor key more than that of a major key, for its raised leading tone", () => {
    expect(distanceFromTonic(chord("G"), key("C", "Minor"))).toBe(6);
  });
});
