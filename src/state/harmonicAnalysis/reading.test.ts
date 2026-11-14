import { describe, expect, it } from "vitest";
import type {
  Analysis,
  Hypothesis,
  Revision,
} from "#state/harmonicAnalysis/analysis.ts";
import { clementiSonatina } from "#state/harmonicAnalysis/clementiSonatina.ts";
import { readingsAt } from "#state/harmonicAnalysis/reading.ts";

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

/** An analysis of one event that proposes each hypothesis with the given support. */
function analysisOf(
  hypotheses: readonly Hypothesis[],
  supports: Readonly<Record<string, number>>,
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
        revisions: Object.entries(supports).map(([id, weight]) =>
          proposed(id, weight),
        ),
      },
    ],
    hypotheses,
  };
}

const members = (analysis: Analysis) =>
  readingsAt(analysis, 0).map((reading) => [...reading.memberIds].sort());

describe("readingsAt", () => {
  it("gives one reading with everything in it when nothing competes", () => {
    const analysis = analysisOf([hypothesis("a"), hypothesis("b")], {
      a: 0.5,
      b: 0.4,
    });
    expect(members(analysis)).toEqual([["a", "b"]]);
  });

  it("puts the better supported of two rivals in the first reading and the other in a second", () => {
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
    expect(readingsAt(analysis, 0)[1]?.root?.hypothesis.id).toBe("c-major");
  });

  it("leaves out a hypothesis that has been set aside", () => {
    const analysis = analysisOf(
      [hypothesis("a"), hypothesis("b", { rivals: ["a"] })],
      { a: 0.6, b: 0.1 },
    );
    expect(members(analysis)).toEqual([["a"]]);
  });

  it("lists alternatives from the best supported down", () => {
    const analysis = analysisOf(
      [
        hypothesis("a"),
        hypothesis("b", { rivals: ["a"] }),
        hypothesis("c", { rivals: ["a", "b"] }),
      ],
      { a: 0.6, b: 0.2, c: 0.4 },
    );
    expect(
      readingsAt(analysis, 0).map((reading) => reading.root?.hypothesis.id),
    ).toEqual([undefined, "c", "b"]);
  });
});

describe("readingsAt for the Clementi analysis", () => {
  const atTheEnd = readingsAt(
    clementiSonatina,
    clementiSonatina.events.length - 1,
  );
  const asMeasure7Begins = readingsAt(clementiSonatina, 37);

  it("ends with a best-supported reading that changes key to G major", () => {
    expect(atTheEnd[0]?.memberIds.has("key-G")).toBe(true);
  });

  it("still offers C major to the end as another way of hearing the passage", () => {
    expect(atTheEnd.map((reading) => reading.root?.hypothesis.id)).toContain(
      "key-C-on",
    );
  });

  it("gathers the numerals of C major into the reading that stays in C major", () => {
    const stayingInC = atTheEnd.find(
      (reading) => reading.root?.hypothesis.id === "key-C-on",
    );
    expect(stayingInC?.memberIds.has("numeral-V-8")).toBe(true);
  });

  it("keeps to C major in the best-supported reading as measure 7 begins", () => {
    expect(asMeasure7Begins[0]?.memberIds.has("key-C-on")).toBe(true);
  });
});
