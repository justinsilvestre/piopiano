import { describe, expect, it } from "vitest";
import type { Hypothesis } from "#state/harmonicAnalysis/analysis.ts";
import { labelFormsOf } from "#state/page/harmonicAnalysisLabelForms.ts";

function reading(label: string, shortLabel?: string): Hypothesis {
  return {
    id: "",
    layer: "Cadence",
    label,
    claim: "",
    ...(shortLabel === undefined ? {} : { shortLabel }),
  };
}

describe("labelFormsOf", () => {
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
