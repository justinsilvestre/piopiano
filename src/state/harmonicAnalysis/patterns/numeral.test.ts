import { describe, expect, it } from "vitest";
import { chord, key } from "#state/harmonicAnalysis/patterns/chordForTest.ts";
import { numeralOf } from "#state/harmonicAnalysis/patterns/numeral.ts";

describe("numeralOf", () => {
  it("names G major in C major as V", () => {
    expect(numeralOf(chord("G"), key("C"), 0)?.text).toBe("V");
  });

  it("names a dominant seventh in root position as V⁷", () => {
    expect(numeralOf(chord("G", "DominantSeventh"), key("C"), 0)?.text).toBe(
      "V⁷",
    );
  });

  it("names A minor over C in G major as ii⁶", () => {
    expect(numeralOf(chord("A", "Minor"), key("G"), 1)?.text).toBe("ii⁶");
  });

  it("names a tonic in second inversion I⁶₄", () => {
    expect(numeralOf(chord("G"), key("G"), 2)?.text).toBe("I⁶₄");
  });

  it("names the diminished triad on the leading tone vii°", () => {
    expect(numeralOf(chord("B", "Diminished"), key("C"), 0)?.text).toBe("vii°");
  });

  it("names D major in C major as the dominant of the dominant", () => {
    expect(numeralOf(chord("D"), key("C"), 0)?.text).toBe("V/V");
  });

  it("names the half-diminished seventh on F♯ in C major as a leading-tone chord of V", () => {
    expect(
      numeralOf(chord("F#", "HalfDiminishedSeventh"), key("C"), 0)?.text,
    ).toBe("viiø⁷/V");
  });

  it("gives no numeral to a chord neither of the key nor leading into one of its chords", () => {
    expect(numeralOf(chord("F#"), key("C"), 0)).toBeUndefined();
  });

  it("names D♭ major in first inversion in C as the Neapolitan sixth", () => {
    expect(numeralOf(chord("Db"), key("C"), 1)?.text).toBe("♭II⁶");
  });

  it("names the German augmented sixth over A♭ in C", () => {
    expect(numeralOf(chord("Ab", "GermanSixth"), key("C"), 0)?.text).toBe(
      "Ger⁺⁶",
    );
  });

  it("names A♭ major in C as ♭VI borrowed from C minor", () => {
    expect(numeralOf(chord("Ab"), key("C"), 0)?.text).toBe("♭VI");
  });

  it("names F minor in C as iv borrowed from C minor", () => {
    expect(numeralOf(chord("F", "Minor"), key("C"), 0)?.kind).toBe("Borrowed");
  });

  it("names G augmented in C as V⁺", () => {
    expect(numeralOf(chord("G", "Augmented"), key("C"), 0)?.text).toBe("V⁺");
  });

  it("names G⁹ in C as V⁹", () => {
    expect(numeralOf(chord("G", "DominantNinth"), key("C"), 0)?.text).toBe(
      "V⁹",
    );
  });

  it("names G⁷ in F major as the dominant of the dominant", () => {
    expect(numeralOf(chord("G", "DominantSeventh"), key("F"), 0)?.text).toBe(
      "V⁷/V",
    );
  });
});
