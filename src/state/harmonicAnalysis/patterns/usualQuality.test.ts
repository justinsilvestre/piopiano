import { describe, expect, it } from "vitest";
import { key } from "#state/harmonicAnalysis/patterns/chordForTest.ts";
import { usualQualityOf } from "#state/harmonicAnalysis/patterns/usualQuality.ts";

const A = 9;
const B = 11;
const D = 2;
const E = 4;
const G = 7;

describe("usualQualityOf", () => {
  describe("in C minor", () => {
    it("gives the half-diminished seventh on the second degree", () => {
      expect(usualQualityOf(key("C", "Minor"), D, "Seventh")).toBe(
        "HalfDiminishedSeventh",
      );
    });

    it("gives the dominant seventh on the fifth degree, with the raised seventh degree", () => {
      expect(usualQualityOf(key("C", "Minor"), G, "Seventh")).toBe(
        "DominantSeventh",
      );
    });

    it("gives nothing on the raised sixth degree", () => {
      expect(usualQualityOf(key("C", "Minor"), A, "Seventh")).toBeUndefined();
    });
  });

  describe("in A minor", () => {
    it("gives the diminished triad on the second degree", () => {
      expect(usualQualityOf(key("A", "Minor"), B, "Triad")).toBe("Diminished");
    });
  });

  describe("in C major", () => {
    it("gives the minor seventh on the third degree", () => {
      expect(usualQualityOf(key("C"), E, "Seventh")).toBe("MinorSeventh");
    });

    it("gives nothing for a ninth chord", () => {
      expect(usualQualityOf(key("C"), G, "Ninth")).toBeUndefined();
    });
  });
});
