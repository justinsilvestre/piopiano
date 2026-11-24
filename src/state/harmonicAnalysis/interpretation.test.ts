import { describe, expect, it } from "vitest";
import type {
  Analysis,
  Hypothesis,
  Revision,
} from "#state/harmonicAnalysis/analysis.ts";
import { clementiSonatina } from "#state/harmonicAnalysis/clementiSonatina/clementiSonatina.ts";
import { interpretationsAt } from "#state/harmonicAnalysis/interpretation.ts";

const proposed = (hypothesisId: string, weight: number): Revision => ({
  hypothesisId,
  kind: "Emergence",
  span: { start: 0, end: undefined },
  evidence: [{ kind: "Weighed", rule: "Continuity", weight, note: "" }],
});

const hypothesis = (
  id: string,
  links: Partial<Hypothesis> = {},
): Hypothesis => ({ id, layer: "Key", label: id, claim: "", ...links });

/** An analysis of one event that proposes each hypothesis with the given likelihood. */
function analysisOf(
  hypotheses: readonly Hypothesis[],
  likelihoods: Readonly<Record<string, number>>,
): Analysis {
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
        onset: 0,
        heard: "",
        revisions: Object.entries(likelihoods).map(([id, weight]) =>
          proposed(id, weight),
        ),
      },
    ],
    hypotheses,
  };
}

const members = (analysis: Analysis) =>
  interpretationsAt(analysis, 0).map((interpretation) =>
    [...interpretation.memberIds].sort(),
  );

describe("interpretationsAt", () => {
  it("gives one interpretation with everything in it when nothing competes", () => {
    const analysis = analysisOf([hypothesis("a"), hypothesis("b")], {
      a: 0.5,
      b: 0.4,
    });
    expect(members(analysis)).toEqual([["a", "b"]]);
  });

  it("puts the likelier of two rivals in the first interpretation and the other in a second", () => {
    const analysis = analysisOf(
      [hypothesis("a"), hypothesis("b", { rivals: ["a"] })],
      { a: 0.3, b: 0.6 },
    );
    expect(members(analysis)).toEqual([["b"], ["a"]]);
  });

  it("keeps a hypothesis together with what it depends on", () => {
    const analysis = analysisOf(
      [
        hypothesis("c-major"),
        hypothesis("g-major", { rivals: ["c-major"] }),
        hypothesis("dominant", { dependsOn: ["c-major"] }),
        hypothesis("tonic", { dependsOn: ["g-major"] }),
      ],
      { "c-major": 0.3, "g-major": 0.6, dominant: 0.5, tonic: 0.4 },
    );
    expect(members(analysis)).toEqual([
      ["g-major", "tonic"],
      ["c-major", "dominant"],
    ]);
  });

  it("names an alternative after the hypothesis its other differences depend on", () => {
    const analysis = analysisOf(
      [
        hypothesis("c-major"),
        hypothesis("g-major", { rivals: ["c-major"] }),
        hypothesis("dominant", { dependsOn: ["c-major"] }),
      ],
      { "c-major": 0.3, "g-major": 0.6, dominant: 0.5 },
    );
    expect(interpretationsAt(analysis, 0)[1]?.root?.hypothesis.id).toBe(
      "c-major",
    );
  });

  it("leaves out a hypothesis that has been set aside", () => {
    const analysis = analysisOf(
      [hypothesis("a"), hypothesis("b", { rivals: ["a"] })],
      { a: 0.6, b: 0.1 },
    );
    expect(members(analysis)).toEqual([["a"]]);
  });

  it("lists alternatives from the likeliest down", () => {
    const analysis = analysisOf(
      [
        hypothesis("a"),
        hypothesis("b", { rivals: ["a"] }),
        hypothesis("c", { rivals: ["a", "b"] }),
      ],
      { a: 0.6, b: 0.2, c: 0.4 },
    );
    expect(
      interpretationsAt(analysis, 0).map(
        (interpretation) => interpretation.root?.hypothesis.id,
      ),
    ).toEqual([undefined, "c", "b"]);
  });
});

/**
 * The hand-written analysis of Clementi's Sonatina records how the passage was first heard, before the engine analysed it.
 * These tests check that record, not the engine, which now hears measure 8 differently: it keeps C major likeliest at the cadence and offers G major beside it.
 */
describe("interpretationsAt for the hand-written Clementi analysis, the record of the first hearing", () => {
  const atTheEnd = interpretationsAt(
    clementiSonatina,
    clementiSonatina.events.length - 1,
  );
  const asMeasure7Begins = interpretationsAt(clementiSonatina, 37);

  it("ends with a most likely interpretation that changes key to G major", () => {
    expect(atTheEnd[0]?.memberIds.has("key-G")).toBe(true);
  });

  it("still offers C major to the end as another way of hearing the passage", () => {
    expect(
      atTheEnd.map((interpretation) => interpretation.root?.hypothesis.id),
    ).toContain("key-C-on");
  });

  it("gathers the numerals of C major into the interpretation that stays in C major", () => {
    const stayingInC = atTheEnd.find(
      (interpretation) => interpretation.root?.hypothesis.id === "key-C-on",
    );
    expect(stayingInC?.memberIds.has("numeral-V-8")).toBe(true);
  });

  it("keeps to C major in the most likely interpretation as measure 7 begins", () => {
    expect(asMeasure7Begins[0]?.memberIds.has("key-C-on")).toBe(true);
  });
});
