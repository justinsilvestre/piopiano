import { describe, expect, it } from "vitest";
import { key } from "#state/harmonicAnalysis/patterns/chordForTest.ts";
import type { Key } from "#state/harmonicAnalysis/patterns/key.ts";
import { chordOfNumeral } from "./chord-of-numeral";
import { appliedKeyOf, expertChordOf, ideasOf } from "./idea-of-label";
import type { ExpertLabel } from "./read-roman-text";

const label = (numeral: string, inKey: Key = key("C")): ExpertLabel => ({
  measure: 1,
  beat: 1,
  key: inKey,
  numeral,
  chord: chordOfNumeral(numeral, inKey),
});

const ideas = (numeral: string, inKey?: Key, next?: string) =>
  ideasOf(label(numeral, inKey), {
    previous: undefined,
    next: next === undefined ? undefined : label(next, inKey),
  });

describe("ideasOf", () => {
  describe("for applied chords", () => {
    it("finds an applied dominant", () => {
      expect(ideas("V7/V")).toEqual(["Applied"]);
    });

    it("finds an applied leading-tone chord", () => {
      expect(ideas("viio65/ii")).toEqual(["Applied"]);
    });

    it("leaves out an inverted dominant whose figure is written with a slash", () => {
      expect(ideas("V4/3")).toEqual([]);
    });

    it("leaves out a half-diminished seventh written with a slash", () => {
      expect(ideas("vii/o7")).toEqual([]);
    });

    it("finds an applied dominant whose figure is written with a slash", () => {
      expect(ideas("V6/5/IV")).toEqual(["Applied"]);
    });

    it("leaves out a chord applied that is not a dominant or leading-tone chord", () => {
      expect(ideas("IV/IV")).toEqual([]);
    });
  });

  describe("for the Neapolitan", () => {
    it("finds it written as N", () => {
      expect(ideas("N6", key("C", "Minor"))).toEqual(["Neapolitan"]);
    });

    it("finds it written as bII", () => {
      expect(ideas("bII6", key("C", "Minor"))).toEqual(["Neapolitan"]);
    });
  });

  it("finds an augmented sixth chord", () => {
    expect(ideas("Ger65")).toEqual(["AugmentedSixth"]);
  });

  describe("for mode mixture in a major key", () => {
    it("finds the minor subdominant", () => {
      expect(ideas("iv6")).toEqual(["Mixture"]);
    });

    it("finds the lowered submediant", () => {
      expect(ideas("bVI")).toEqual(["Mixture"]);
    });

    it("finds the diminished seventh on the leading tone", () => {
      expect(ideas("viio7")).toEqual(["Mixture"]);
    });

    it("leaves out the diminished triad on the leading tone, which major has", () => {
      expect(ideas("viio6")).toEqual([]);
    });

    it("leaves out the same chords in a minor key", () => {
      expect(ideas("iv6", key("C", "Minor"))).toEqual([]);
    });

    it("leaves out the minor supertonic, which major has", () => {
      expect(ideas("ii6")).toEqual([]);
    });
  });

  describe("for the cadential six-four", () => {
    it("finds it written as Cad64", () => {
      expect(ideas("Cad64")).toEqual(["CadentialSixFour"]);
    });

    it("finds a tonic six-four followed by the dominant", () => {
      expect(ideas("I64", key("C"), "V7")).toEqual(["CadentialSixFour"]);
    });

    it("leaves out a tonic six-four followed by another chord", () => {
      expect(ideas("I64", key("C"), "IV")).toEqual([]);
    });
  });

  it("finds a change of key", () => {
    expect(
      ideasOf(label("I", key("G")), { previous: label("V"), next: undefined }),
    ).toEqual(["KeyChange"]);
  });
});

describe("expertChordOf", () => {
  it("reads a Neapolitan written as N as the major chord on the lowered second degree", () => {
    expect(expertChordOf(label("N6", key("C", "Minor")))?.root).toEqual({
      letter: "D",
      alter: -1,
    });
  });
});

describe("appliedKeyOf", () => {
  it("gives the key an applied chord points to", () => {
    expect(appliedKeyOf(label("V7/ii"))).toEqual(key("D", "Minor"));
  });

  it("reads the key applied to after a figure written with a slash", () => {
    expect(appliedKeyOf(label("V4/3/IV"))).toEqual(key("F"));
  });
});
