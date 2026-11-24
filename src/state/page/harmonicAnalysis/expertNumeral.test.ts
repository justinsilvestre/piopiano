import { describe, expect, it } from "vitest";
import {
  changesInWords,
  expertLabelFormsOf,
  numeralWithoutChanges,
} from "#state/page/harmonicAnalysis/expertNumeral.ts";

describe("numeralWithoutChanges", () => {
  it("leaves out the notes left out of the chord and added to it", () => {
    expect(numeralWithoutChanges("V[no5][no3][add#7][addb6][add4]")).toBe("V");
  });

  it("keeps the chord the numeral is applied to", () => {
    expect(numeralWithoutChanges("V7[no3][add4]/vi")).toBe("V7/vi");
  });
});

describe("changesInWords", () => {
  it("names the members left out and the notes added", () => {
    expect(changesInWords("V[no5][no3][add#7][addb6][add4]")).toBe(
      "V without its fifth or third, with a raised seventh, a lowered sixth and a fourth above its root",
    );
  });

  it("names a root left out", () => {
    expect(changesInWords("IV6[no1][add2]")).toBe(
      "IV6 without its root, with a second above its root",
    );
  });

  it("names a note added to a complete chord", () => {
    expect(changesInWords("I6[add9]")).toBe("I6 with a ninth above its root");
  });

  it("keeps the chord the numeral is applied to", () => {
    expect(changesInWords("V7[no3][add4]/V")).toBe(
      "V7/V without its third, with a fourth above its root",
    );
  });

  it("has nothing to say about a numeral with no changes", () => {
    expect(changesInWords("V7")).toBeUndefined();
  });
});

describe("expertLabelFormsOf", () => {
  it("shortens a label with changes to its numeral, marked as shortened", () => {
    expect(expertLabelFormsOf("V[no5][no3][add#7][addb6][add4]")).toEqual([
      "V[no5][no3][add#7][addb6][add4]",
      "V…",
    ]);
  });

  it("gives a numeral with no changes alone", () => {
    expect(expertLabelFormsOf("V43")).toEqual(["V43"]);
  });
});
