import { describe, expect, it } from "vitest";
import { chord } from "#state/harmonicAnalysis/patterns/chordForTest.ts";
import { mediantRelationOf } from "#state/harmonicAnalysis/patterns/mediant.ts";

describe("mediantRelationOf", () => {
  it("hears C major and E major as chromatic mediants", () => {
    expect(mediantRelationOf(chord("C"), chord("E"))?.id).toBe(
      "chromatic-mediant-relationship",
    );
  });

  it("hears C major and A minor as diatonic mediants", () => {
    expect(mediantRelationOf(chord("C"), chord("A", "Minor"))?.id).toBe(
      "diatonic-mediant-relationship",
    );
  });

  it("hears C major and A♭ minor as doubly chromatic mediants", () => {
    expect(mediantRelationOf(chord("C"), chord("Ab", "Minor"))?.id).toBe(
      "doubly-chromatic-mediant-relationship",
    );
  });

  it("hears the triad of a dominant seventh chord in the relationship", () => {
    expect(
      mediantRelationOf(chord("C"), chord("Eb", "DominantSeventh"))?.id,
    ).toBe("chromatic-mediant-relationship");
  });

  it("finds none between chords whose roots are a fifth apart", () => {
    expect(mediantRelationOf(chord("C"), chord("G"))).toBeUndefined();
  });

  it("finds none with a diminished triad", () => {
    expect(
      mediantRelationOf(chord("C"), chord("E", "Diminished")),
    ).toBeUndefined();
  });
});
