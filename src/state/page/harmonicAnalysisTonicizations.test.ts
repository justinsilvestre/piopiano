import { describe, expect, it } from "vitest";
import {
  type Hypothesis,
  hypothesesOf,
} from "#state/harmonicAnalysis/analysis.ts";
import { engineClementiSonatina } from "#state/harmonicAnalysis/engineClementiSonatina.ts";
import { kostka } from "#state/harmonicAnalysis/patterns/pattern.ts";
import {
  keyLeanedTo,
  tonicizationLabelForms,
  tonicizationNamed,
  tonicizationOf,
} from "#state/page/harmonicAnalysisTonicizations.ts";

const analysis = engineClementiSonatina();
const reachedFromHalfDiminished = hypothesesOf(analysis).find(
  (each) => each.id === "tonicization:numeral:chord:35-37:F♯ø7:C",
) as Hypothesis;

describe("tonicizationOf", () => {
  it("reads the key the tonicization is heard in from its applied chord", () => {
    expect(tonicizationOf(analysis, reachedFromHalfDiminished)?.key).toEqual({
      tonic: { letter: "C", alter: 0 },
      mode: "Major",
    });
  });

  it("reads the scale degree of the triad it leans to", () => {
    expect(tonicizationOf(analysis, reachedFromHalfDiminished)?.degree).toBe(5);
  });

  it("gives nothing for another reading", () => {
    const key = hypothesesOf(analysis).find(
      (each) => each.layer === "Key" && each.label === "C major",
    ) as Hypothesis;
    expect(tonicizationOf(analysis, key)).toBeUndefined();
  });
});

describe("keyLeanedTo", () => {
  it("finds the key of a major key's dominant", () => {
    expect(
      keyLeanedTo({ tonic: { letter: "A", alter: 0 }, mode: "Major" }, "V"),
    ).toEqual({ tonic: { letter: "E", alter: 0 }, mode: "Major" });
  });

  it("finds the minor key of a major key's sixth degree", () => {
    expect(
      keyLeanedTo({ tonic: { letter: "E", alter: -1 }, mode: "Major" }, "vi"),
    ).toEqual({ tonic: { letter: "C", alter: 0 }, mode: "Minor" });
  });

  it("finds a minor key's seventh degree on its natural scale", () => {
    expect(
      keyLeanedTo({ tonic: { letter: "A", alter: 0 }, mode: "Minor" }, "VII"),
    ).toEqual({ tonic: { letter: "G", alter: 0 }, mode: "Major" });
  });
});

describe("tonicizationLabelForms", () => {
  it("names the chord it leans to with its key, then without, then alone", () => {
    expect(
      tonicizationLabelForms(
        tonicizationOf(analysis, reachedFromHalfDiminished),
      ),
    ).toEqual(["leans to its V, G major", "leans to its V", "V"]);
  });
});

describe("tonicizationNamed", () => {
  const named = tonicizationNamed(analysis, reachedFromHalfDiminished);

  it("names it for the chord it leans to", () => {
    expect(named.label).toBe("leans to its V, G major");
  });

  it("says that the music stays in its key while it leans toward that chord", () => {
    expect(named.claim).toBe(
      "Still in C major. For a moment the music leans toward G major, its V, by way of viiø⁷/V, without leaving the key.",
    );
  });

  it("adds Kostka, Payne & Almén's account of tonicization to its definition", () => {
    expect(named.pattern?.variants?.at(-1)?.citation).toEqual(kostka(256));
  });

  it("gives any other reading back as it is", () => {
    const key = hypothesesOf(analysis).find(
      (each) => each.layer === "Key",
    ) as Hypothesis;
    expect(tonicizationNamed(analysis, key)).toBe(key);
  });
});
