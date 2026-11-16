import { describe, expect, it } from "vitest";
import type { Analysis, Hypothesis } from "#state/harmonicAnalysis/analysis.ts";
import { at, emerged, heard } from "#state/harmonicAnalysis/authoring.ts";
import { alternativesOffered } from "#state/page/harmonicAnalysisAlternatives.ts";

/** An analysis of one event that proposes the keys given, each with its label and its likelihood, as rivals of one another. */
function analysisOf(
  keys: Readonly<
    Record<string, readonly [label: string, likelihood: number, beat?: number]>
  >,
): Analysis {
  const ids = Object.keys(keys);
  return {
    title: "",
    composer: "",
    excerpt: "",
    musicXml: "",
    firstMeasureNumber: 1,
    measureLength: 1,
    beatLength: 0.25,
    length: 1,
    events: [
      {
        ...heard(
          0,
          "",
          ...ids.map((id) => ({
            ...emerged(id, {
              start: at(1, keys[id]?.[2] ?? 1),
              end: at(1, (keys[id]?.[2] ?? 1) + 1),
            }),
            standing: "Live" as const,
          })),
        ),
        likelihoods: new Map(ids.map((id) => [id, keys[id]?.[1] ?? 0])),
      },
    ],
    hypotheses: ids.map(
      (id): Hypothesis => ({
        id,
        layer: "Key",
        label: keys[id]?.[0] ?? id,
        claim: "",
        rivals: ids.filter((other) => other !== id),
      }),
    ),
  };
}

const rootIdsOffered = (analysis: Analysis) =>
  alternativesOffered(analysis, 0).map((each) => each.rootIds);

describe("alternativesOffered", () => {
  it("offers each less likely reading, the likeliest first", () => {
    const analysis = analysisOf({
      home: ["C major", 1],
      far: ["F major", 0.3],
      near: ["G major", 0.6],
    });
    expect(rootIdsOffered(analysis)).toEqual([["near"], ["far"]]);
  });

  it("offers readings with the same name in the same measures as one", () => {
    const analysis = analysisOf({
      home: ["C major", 1],
      near: ["G major", 0.6],
      nearAgain: ["G major", 0.5],
    });
    expect(rootIdsOffered(analysis)).toEqual([["near", "nearAgain"]]);
  });

  it("offers readings with the same name apart when they lie in different parts of a measure", () => {
    const analysis = analysisOf({
      home: ["C major", 1],
      near: ["G major", 0.6, 1],
      nearLater: ["G major", 0.5, 3],
    });
    expect(rootIdsOffered(analysis)).toEqual([["near"], ["nearLater"]]);
  });

  it("names a group of readings after the likeliest of them", () => {
    const analysis = analysisOf({
      home: ["C major", 1],
      near: ["G major", 0.6],
      nearAgain: ["G major", 0.5],
    });
    expect(alternativesOffered(analysis, 0)[0]?.root.hypothesis.id).toBe(
      "near",
    );
  });

  it("does not offer a reading with no likelihood", () => {
    const analysis = analysisOf({
      home: ["C major", 1],
      unheard: ["F♯ minor", 0],
    });
    expect(rootIdsOffered(analysis)).toEqual([]);
  });

  it("says in which measures the reading lies", () => {
    const analysis = analysisOf({
      home: ["C major", 1],
      near: ["G major", 0.6],
    });
    expect(alternativesOffered(analysis, 0)[0]?.place).toBe("m. 1");
  });
});
