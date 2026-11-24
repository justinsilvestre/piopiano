import { describe, expect, it } from "vitest";
import {
  type Hypothesis,
  hypothesesOf,
} from "#state/harmonicAnalysis/analysis.ts";
import { engineClementiSonatina } from "#state/harmonicAnalysis/clementiSonatina/engineClementiSonatina.ts";
import { kostka } from "#state/harmonicAnalysis/patterns/pattern.ts";
import {
  keyTonicized,
  tonicizationLabelForms,
  tonicizationNamed,
  tonicizationOf,
} from "#state/page/harmonicAnalysis/tonicizations.ts";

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

  it("reads the scale degree of the triad it tonicizes", () => {
    expect(tonicizationOf(analysis, reachedFromHalfDiminished)?.degree).toBe(5);
  });

  it("gives nothing for another reading", () => {
    const key = hypothesesOf(analysis).find(
      (each) => each.layer === "Key" && each.label === "C major",
    ) as Hypothesis;
    expect(tonicizationOf(analysis, key)).toBeUndefined();
  });
});

describe("keyTonicized", () => {
  it("finds the key of a major key's dominant", () => {
    expect(
      keyTonicized({ tonic: { letter: "A", alter: 0 }, mode: "Major" }, "V"),
    ).toEqual({ tonic: { letter: "E", alter: 0 }, mode: "Major" });
  });

  it("finds the minor key of a major key's sixth degree", () => {
    expect(
      keyTonicized({ tonic: { letter: "E", alter: -1 }, mode: "Major" }, "vi"),
    ).toEqual({ tonic: { letter: "C", alter: 0 }, mode: "Minor" });
  });

  it("finds a minor key's seventh degree on its natural scale", () => {
    expect(
      keyTonicized({ tonic: { letter: "A", alter: 0 }, mode: "Minor" }, "VII"),
    ).toEqual({ tonic: { letter: "G", alter: 0 }, mode: "Major" });
  });
});

describe("tonicizationLabelForms", () => {
  it("names the chord it tonicizes with its key, then without, then alone", () => {
    expect(
      tonicizationLabelForms(
        tonicizationOf(analysis, reachedFromHalfDiminished),
      ),
    ).toEqual(["tonicization of V (G major)", "tonicization of V", "V"]);
  });
});

describe("tonicizationNamed", () => {
  const named = tonicizationNamed(analysis, reachedFromHalfDiminished);

  it("names it for the chord it tonicizes", () => {
    expect(named.label).toBe("tonicization of V (G major)");
  });

  it("says that the music stays in its key while that chord is tonicized", () => {
    expect(named.claim).toBe(
      "Still in C major. A tonicization of V: for a moment the music treats G major, its V, as a tonic, by way of viiø⁷/V, without leaving the key.",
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
