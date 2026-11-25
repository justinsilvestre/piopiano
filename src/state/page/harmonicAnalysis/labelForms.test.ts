import { describe, expect, it } from "vitest";
import type { Hypothesis } from "#state/harmonicAnalysis/analysis.ts";
import {
  labelFormsOf,
  labelWidthOf,
} from "#state/page/harmonicAnalysis/labelForms.ts";

function reading(label: string, shortLabel?: string): Hypothesis {
  return {
    id: "",
    layer: "Cadence",
    label,
    claim: "",
    ...(shortLabel === undefined ? {} : { shortLabel }),
  };
}

function readingIn(layer: Hypothesis["layer"], label: string): Hypothesis {
  return { id: "", layer, label, claim: "" };
}

describe("labelFormsOf", () => {
  it("gives a chord without its bass as its shortest form", () => {
    expect(labelFormsOf(readingIn("Harmony", "Emaj7/G♯")).at(-1)).toBe("Emaj7");
  });

  it("keeps the basses of a succession of chords", () => {
    expect(labelFormsOf(readingIn("Harmony", "Emaj7/G♯–C♯m"))).toEqual([
      "Emaj7/G♯–C♯m",
    ]);
  });

  it("gives a deceptive progression as its chords alone", () => {
    expect(labelFormsOf(readingIn("Function", "V⁷–V⁷/iv deceptive"))).toEqual([
      "V⁷–V⁷/iv deceptive",
      "V⁷–V⁷/iv",
    ]);
  });

  it("gives a chord of a pedal without its key, then without the word", () => {
    expect(labelFormsOf(readingIn("Function", "C: IV⁶₄ pedal"))).toEqual([
      "C: IV⁶₄ pedal",
      "IV⁶₄ pedal",
      "IV⁶₄",
    ]);
  });

  it("writes a seventh chord's numeral in root position as its shortest form", () => {
    expect(labelFormsOf(readingIn("Function", "A: V⁴₃/IV")).at(-1)).toBe(
      "V⁷/IV",
    );
  });

  it("writes a triad's numeral without its figures as its shortest form", () => {
    expect(labelFormsOf(readingIn("Function", "C: vii°⁶")).at(-1)).toBe("vii°");
  });

  it("keeps the figures of an augmented sixth chord", () => {
    expect(labelFormsOf(readingIn("Function", "Dm: Ger⁺⁶")).at(-1)).toBe(
      "Ger⁺⁶",
    );
  });

  it("names a change of key by the key it goes to", () => {
    expect(labelFormsOf(readingIn("Key", "E♭ major → C major")).at(-1)).toBe(
      "→ C major",
    );
  });

  it("names a group closing with a cadence by the cadence, then by the cadence's abbreviation", () => {
    expect(
      labelFormsOf(readingIn("Group", "Group closing with a half cadence")),
    ).toEqual(["Group closing with a half cadence", "to a half cadence", "HC"]);
  });

  it("names a group closing with an imperfect authentic cadence by its abbreviation last", () => {
    expect(
      labelFormsOf(
        readingIn("Group", "Group closing with an imperfect authentic cadence"),
      ).at(-1),
    ).toBe("IAC");
  });

  it("names a sequence by its kind alone", () => {
    expect(
      labelFormsOf(readingIn("Phrase", "Descending-fifths sequence")).at(-1),
    ).toBe("Sequence");
  });

  it("abbreviates a cadence's name, then leaves out its key", () => {
    expect(
      labelFormsOf(reading("Perfect authentic cadence in G major")),
    ).toEqual([
      "Perfect authentic cadence in G major",
      "PAC in G major",
      "PAC",
    ]);
  });

  it("abbreviates only the cadence's name in a kind of imperfect authentic cadence", () => {
    expect(
      labelFormsOf(reading("Inverted imperfect authentic cadence in F♯ minor")),
    ).toEqual([
      "Inverted imperfect authentic cadence in F♯ minor",
      "Inverted IAC in F♯ minor",
      "Inverted IAC",
    ]);
  });

  it("leaves out the key of a progression", () => {
    expect(labelFormsOf(reading("T–D–T in C major"))).toEqual([
      "T–D–T in C major",
      "T–D–T",
    ]);
  });

  it("leaves out what a label adds in parentheses", () => {
    expect(labelFormsOf(reading("Sus (consonant)"))).toEqual([
      "Sus (consonant)",
      "Sus",
    ]);
  });

  it("ends with the reading's own short label", () => {
    expect(labelFormsOf(reading("C: V⁶₅/V", "V⁶₅/V"))).toEqual([
      "C: V⁶₅/V",
      "V⁶₅/V",
    ]);
  });

  it("gives a label with no shorter form alone", () => {
    expect(labelFormsOf(reading("Bm⁷/A"))).toEqual(["Bm⁷/A"]);
  });
});

describe("labelWidthOf", () => {
  it("allows less room for slim characters than for as many wide ones", () => {
    expect(labelWidthOf("G: viiø⁷")).toBeLessThan(labelWidthOf("Bass: F♯"));
  });

  it("allows more room for a longer label", () => {
    expect(labelWidthOf("Half cadence in C major")).toBeGreaterThan(
      labelWidthOf("Half cadence"),
    );
  });

  it("allows more room for broad letters than for as many narrow ones", () => {
    expect(labelWidthOf("Cm")).toBeGreaterThan(labelWidthOf("cn"));
  });
});
