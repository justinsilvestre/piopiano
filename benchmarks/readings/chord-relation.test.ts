import { describe, expect, it } from "vitest";
import { chord, key } from "#state/harmonicAnalysis/patterns/chordForTest.ts";
import { chordOfNumeral } from "../references/chord-of-numeral";
import { chordRelationOf } from "./chord-relation";

const expert = (numeral: string) => chordOfNumeral(numeral, key("C"));

describe("chordRelationOf", () => {
  it("names a missing chord", () => {
    expect(chordRelationOf(expert("I"), undefined)).toBe("NoChord");
  });

  it("names a chord on the same root with another triad", () => {
    expect(chordRelationOf(expert("I"), chord("C", "Minor"))).toBe(
      "SameRootOtherQuality",
    );
  });

  it("names iii for I as a third above", () => {
    expect(chordRelationOf(expert("I"), chord("E", "Minor"))).toBe(
      "ThirdAbove",
    );
  });

  it("names vi for I as a third below", () => {
    expect(chordRelationOf(expert("I"), chord("A", "Minor"))).toBe(
      "ThirdBelow",
    );
  });

  it("names I for V as a fifth apart", () => {
    expect(chordRelationOf(expert("V"), chord("C"))).toBe("FifthApart");
  });

  it("names IV for V as sharing no note", () => {
    expect(chordRelationOf(expert("V"), chord("F"))).toBe("NoSharedNote");
  });

  it("names vi⁷ for I as a seventh chord holding the triad", () => {
    expect(chordRelationOf(expert("I"), chord("A", "MinorSeventh"))).toBe(
      "SeventhChordHoldingTriad",
    );
  });

  it("names vii° for V⁷ as the triad inside the seventh chord", () => {
    expect(chordRelationOf(expert("V7"), chord("B", "Diminished"))).toBe(
      "TriadInsideSeventhChord",
    );
  });

  it("names a dominant seventh for a German sixth as the same notes", () => {
    expect(
      chordRelationOf(
        chordOfNumeral("Ger65", key("C")),
        chord("Ab", "DominantSeventh"),
      ),
    ).toBe("SameNotes");
  });

  it("names an enharmonic seventh chord on another root as the same notes", () => {
    expect(
      chordRelationOf(
        chordOfNumeral("viio7", key("C")),
        chord("D", "DiminishedSeventh"),
      ),
    ).toBe("SameNotes");
  });

  it("names iii⁷ for V⁷ as a seventh chord holding the triad", () => {
    expect(chordRelationOf(expert("V7"), chord("E", "MinorSeventh"))).toBe(
      "SeventhChordHoldingTriad",
    );
  });
});
