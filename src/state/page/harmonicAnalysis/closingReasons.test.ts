import { describe, expect, it } from "vitest";
import type {
  Analysis,
  Evidence,
  Hypothesis,
} from "#state/harmonicAnalysis/analysis.ts";
import {
  because,
  emerged,
  heard,
  revised,
  spanned,
} from "#state/harmonicAnalysis/authoring.ts";
import { noLongerGiven } from "#state/harmonicAnalysis/engine/rebuilding.ts";
import { closingReasonsNamed } from "#state/page/harmonicAnalysis/closingReasons.ts";

const hypotheses: readonly Hypothesis[] = [
  { id: "key-G", layer: "Key", label: "G major", claim: "" },
  { id: "key-D", layer: "Key", label: "D major", claim: "" },
  { id: "chord-D", layer: "Harmony", label: "D", claim: "" },
  {
    id: "V64",
    layer: "Function",
    label: "G: V⁶₄",
    claim: "",
    dependsOn: ["chord-D", "key-G"],
  },
  {
    id: "V6",
    layer: "Function",
    label: "G: V⁶",
    claim: "",
    dependsOn: ["chord-D", "key-G"],
  },
  {
    id: "I-in-D",
    layer: "Function",
    label: "D: I",
    claim: "",
    dependsOn: ["chord-D", "key-D"],
  },
  { id: "hc", layer: "Cadence", label: "Half cadence in G major", claim: "" },
  {
    id: "phrase",
    layer: "Phrase",
    label: "Phrase",
    claim: "",
    dependsOn: ["hc"],
  },
];

const keyGone: Evidence = {
  kind: "Finding",
  finding: "The music here is no longer heard in G major.",
};
const notGiven: Evidence = {
  kind: "Finding",
  finding: noLongerGiven.condition,
};
const whole = { start: 0, end: undefined };
const likely = because("Continuity", 0.6, "");

function passage(...second: Parameters<typeof heard>[2][]): Analysis {
  return {
    title: "",
    composer: "",
    excerpt: "",
    musicXml: "",
    firstMeasureNumber: 1,
    measureLength: 1,
    beatLength: 0.25,
    length: 2,
    hypotheses,
    events: [
      heard(
        0,
        "",
        ...["key-G", "key-D", "chord-D", "V64", "hc", "phrase"].map((id) =>
          emerged(id, whole, likely),
        ),
      ),
      heard(1, "", ...second),
    ],
  };
}

const findingOf = (analysis: Analysis, id: string, evidence: Evidence) =>
  closingReasonsNamed(
    analysis,
    1,
    hypotheses.find((each) => each.id === id) as Hypothesis,
    [evidence],
  )[0];

describe("closingReasonsNamed", () => {
  describe("for a Roman numeral replaced by another position of its chord in the same key", () => {
    const analysis = passage(
      revised("Closure", "V64", keyGone),
      emerged("V6", whole, likely),
    );

    it("names the new position", () => {
      expect(findingOf(analysis, "V64", keyGone)).toEqual({
        kind: "Finding",
        finding:
          "Its chord is now heard over another note in the bass, as G: V⁶.",
      });
    });
  });

  describe("for a Roman numeral that another position of its chord now reaches back over", () => {
    const analysis: Analysis = {
      ...passage(),
      events: [
        heard(
          0,
          "",
          ...["key-G", "chord-D", "V64"].map((id) =>
            emerged(id, whole, likely),
          ),
        ),
        heard(1, "", emerged("V6", { start: 1, end: undefined }, likely)),
        heard(
          1.5,
          "",
          spanned("Resegmentation", "V6", whole),
          revised("Closure", "V64", keyGone),
        ),
      ],
    };

    it("names the position that now covers it", () => {
      expect(
        closingReasonsNamed(
          analysis,
          2,
          hypotheses.find((each) => each.id === "V64") as Hypothesis,
          [keyGone],
        )[0],
      ).toEqual({
        kind: "Finding",
        finding:
          "Its chord is now heard over another note in the bass, as G: V⁶.",
      });
    });
  });

  describe("for a Roman numeral whose key no longer holds", () => {
    const analysis = passage(
      revised("Closure", "key-G"),
      revised("Closure", "V64", keyGone),
      emerged("I-in-D", whole, likely),
    );

    it("keeps the analysis's sentence", () => {
      expect(findingOf(analysis, "V64", keyGone)).toEqual(keyGone);
    });
  });

  describe("for a reading whose ground no longer holds", () => {
    const analysis = passage(
      revised("Closure", "hc"),
      revised("Closure", "phrase", notGiven),
    );

    it("names the ground", () => {
      expect(findingOf(analysis, "phrase", notGiven)).toEqual({
        kind: "Finding",
        finding:
          "It rested on “Half cadence in G major” on the Cadences row, which no longer holds.",
      });
    });
  });

  describe("for a reading whose grounds all still hold unchanged", () => {
    const analysis = passage(revised("Closure", "phrase", notGiven));

    it("keeps the analysis's sentence", () => {
      expect(findingOf(analysis, "phrase", notGiven)).toEqual(notGiven);
    });
  });
});
