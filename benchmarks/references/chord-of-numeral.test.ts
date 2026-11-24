import { describe, expect, it } from "vitest";
import { pitchClassOf } from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import type { Key } from "#state/harmonicAnalysis/patterns/key.ts";
import { chordOfNumeral } from "./chord-of-numeral";

const cMinor: Key = { tonic: { letter: "C", alter: 0 }, mode: "Minor" };
const cMajor: Key = { tonic: { letter: "C", alter: 0 }, mode: "Major" };

const rootOf = (numeral: string, key: Key) => {
  const chord = chordOfNumeral(numeral, key);
  return chord && pitchClassOf(chord.root);
};

describe("chordOfNumeral", () => {
  describe("for the root", () => {
    it("takes the degree of the key's scale", () => {
      expect(rootOf("iv7", cMinor)).toBe(5);
    });

    it("takes the natural minor scale for an uppercase sixth degree in minor", () => {
      expect(rootOf("VI6", cMinor)).toBe(8);
    });

    it("raises a lowercase sixth degree in minor", () => {
      expect(rootOf("viø7", cMinor)).toBe(9);
    });

    it("raises a lowercase seventh degree in minor", () => {
      expect(rootOf("viio7", cMinor)).toBe(11);
    });

    it("lowers a degree of the major scale for a flat in front", () => {
      expect(rootOf("bII", cMinor)).toBe(1);
    });

    it("reads a flat in front of the sixth degree in minor as the ordinary sixth degree", () => {
      expect(rootOf("bVI42", cMinor)).toBe(8);
    });

    it("raises a degree of the major scale for a sharp in front", () => {
      expect(rootOf("#ivø7", cMinor)).toBe(6);
    });

    it("reads a sharp in front of the seventh degree in minor as the leading tone", () => {
      expect(rootOf("#viio7", cMinor)).toBe(11);
    });

    it("reads a sharp in front of the sixth degree in minor as the raised sixth degree", () => {
      expect(rootOf("#vio", cMinor)).toBe(9);
    });

    it("reads a sharp in front of the seventh degree of a minor key applied to as its leading tone", () => {
      expect(rootOf("#viio7/v", cMinor)).toBe(6);
    });

    it("reads an applied chord in the key of the chord after the slash", () => {
      expect(rootOf("V7/iv", cMinor)).toBe(0);
    });

    it("reads a chord applied to an applied chord from the right", () => {
      expect(rootOf("V/V/V", cMajor)).toBe(9);
    });

    it("reads the minor key of a lowercase chord after the slash", () => {
      expect(rootOf("viio7/v", cMajor)).toBe(6);
    });

    it("takes the lowered sixth degree for an augmented sixth chord", () => {
      expect(rootOf("Fr43", cMajor)).toBe(8);
    });

    it("leaves bracketed additions and omissions aside", () => {
      expect(rootOf("V7[no5]/iv", cMinor)).toBe(0);
    });

    it("is undefined for a numeral it cannot read", () => {
      expect(chordOfNumeral("Xyz7", cMajor)).toBeUndefined();
    });
  });

  describe("for other spellings in the corpus", () => {
    it("reads figures written with slashes", () => {
      expect(chordOfNumeral("V6/5/V", cMajor)?.inversion).toBe(1);
    });

    it("reads a slash and o as half-diminished", () => {
      expect(chordOfNumeral("ii/o7", cMinor)?.quality).toBe("Diminished");
    });

    it("reads N as the Neapolitan", () => {
      expect(rootOf("N6", cMinor)).toBe(1);
    });

    it("reads a minus sign in front as a flat", () => {
      expect(rootOf("-VI", cMajor)).toBe(8);
    });

    it("reads M or maj for a major seventh", () => {
      expect(chordOfNumeral("IVM7", cMajor)?.hasSeventh).toBe(true);
    });

    it("reads the cadential six-four as the tonic triad in second inversion", () => {
      expect(chordOfNumeral("Cad64", cMinor)).toEqual({
        root: { letter: "C", alter: 0 },
        quality: "Minor",
        hasSeventh: false,
        inversion: 2,
      });
    });
  });

  describe("for the quality", () => {
    it("is major for an uppercase numeral", () => {
      expect(chordOfNumeral("V7", cMinor)?.quality).toBe("Major");
    });

    it("is minor for a lowercase numeral", () => {
      expect(chordOfNumeral("ii", cMajor)?.quality).toBe("Minor");
    });

    it("is diminished for a half-diminished seventh chord", () => {
      expect(chordOfNumeral("iiø65", cMinor)?.quality).toBe("Diminished");
    });

    it("is augmented for a plus sign", () => {
      expect(chordOfNumeral("III+6", cMinor)?.quality).toBe("Augmented");
    });

    it("names the kind of augmented sixth chord", () => {
      expect(chordOfNumeral("It64/iv", cMinor)?.quality).toBe("ItalianSixth");
    });
  });

  describe("for the figure", () => {
    it("reads a triad in first inversion from 6", () => {
      expect(chordOfNumeral("I6", cMajor)?.inversion).toBe(1);
    });

    it("reads a seventh chord in third inversion from 42", () => {
      expect(chordOfNumeral("V42", cMajor)?.inversion).toBe(3);
    });

    it("reads a seventh chord from 65", () => {
      expect(chordOfNumeral("V65", cMajor)?.hasSeventh).toBe(true);
    });

    it("reads a seventh chord in second inversion from 64 with an altered third", () => {
      expect(chordOfNumeral("viio64b3", cMajor)?.inversion).toBe(2);
    });

    it("reads a ninth chord as a seventh chord in root position", () => {
      expect(chordOfNumeral("V9", cMajor)?.inversion).toBe(0);
    });

    it("leaves the inversion of a suspension figure unsettled", () => {
      expect(chordOfNumeral("V754", cMajor)?.inversion).toBeUndefined();
    });

    it("leaves the inversion of an augmented sixth chord in another position unsettled", () => {
      expect(chordOfNumeral("It64/iv", cMinor)?.inversion).toBeUndefined();
    });
  });
});
