import { describe, expect, it } from "vitest";
import { chord, key } from "#state/harmonicAnalysis/patterns/chordForTest.ts";
import { chordOfNumeral } from "../references/chord-of-numeral";
import { readsChordAs } from "./same-reading";

const expert = (numeral: string) => ({
  key: key("C"),
  chord: chordOfNumeral(numeral, key("C")),
});

describe("readsChordAs", () => {
  it("takes the same root and triad quality as the same chord", () => {
    expect(readsChordAs(chord("G", "DominantSeventh"), 0, expert("V"))).toBe(
      true,
    );
  });

  it("takes the dominant for a cadential six-four written as I64", () => {
    expect(readsChordAs(chord("G"), 0, expert("Cad64"))).toBe(true);
  });

  it("takes a tonic six-four for a cadential six-four written as V", () => {
    expect(readsChordAs(chord("C"), 2, expert("V"))).toBe(true);
  });

  it("does not take a tonic in root position for the dominant", () => {
    expect(readsChordAs(chord("C"), 0, expert("V"))).toBe(false);
  });

  it("does not take the dominant for a tonic in root position", () => {
    expect(readsChordAs(chord("G"), 0, expert("I"))).toBe(false);
  });
});
