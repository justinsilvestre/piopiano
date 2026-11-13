import { describe, expect, it } from "vitest";
import type {
  Analysis,
  Hypothesis,
  Revision,
} from "#state/harmonicAnalysis/analysis.ts";
import { commonTimeMeasures } from "#state/harmonicAnalysis/authoring.ts";
import { clementiSonatina } from "#state/harmonicAnalysis/clementiSonatina.ts";
import { membersOf, readingsAt } from "#state/harmonicAnalysis/reading.ts";

const proposed = (hypothesisId: string, weight: number): Revision => ({
  hypothesisId,
  kind: "Emergence",
  span: { start: 0, end: undefined },
  evidence: [{ rule: "Continuity", weight, note: "" }],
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
    measures: commonTimeMeasures(4),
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

/** The root of each reading, the best-supported first, which has none. */
function roots(analysis: Analysis, eventIndex = 0) {
  return [
    undefined,
    ...readingsAt(analysis, eventIndex).alternatives.map(
      ({ root }) => root.hypothesis.id,
    ),
  ];
}

/** The hypotheses of each reading, the best-supported first. */
const members = (analysis: Analysis) =>
  roots(analysis).map((rootId) =>
    [...(membersOf(readingsAt(analysis, 0), rootId) ?? [])].sort(),
  );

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
    expect(roots(analysis)[1]).toBe("c-major");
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
    expect(roots(analysis)).toEqual([undefined, "c", "b"]);
  });
});

describe("readingsAt for hypotheses that have nothing to do with each other", () => {
  const analysis = analysisOf(
    [
      hypothesis("c-major"),
      hypothesis("g-major", { rivals: ["c-major"] }),
      hypothesis("tonic", { dependsOn: ["g-major"] }),
      hypothesis("phrase"),
      hypothesis("period", { rivals: ["phrase"] }),
    ],
    { "c-major": 0.3, "g-major": 0.6, tonic: 0.4, phrase: 0.7, period: 0.2 },
  );

  it("changes only what is tied to an alternative's root", () => {
    expect(members(analysis)[1]).toEqual(["c-major", "phrase"]);
  });

  it("says what an alternative takes up and leaves out of the best-supported reading", () => {
    const [stayingInC] = readingsAt(analysis, 0).alternatives;
    expect([stayingInC?.takenUp, stayingInC?.leftOut]).toEqual([
      ["c-major"],
      ["g-major", "tonic"],
    ]);
  });
});

describe("membersOf", () => {
  it("gives nothing for a root that sets no reading apart", () => {
    const analysis = analysisOf([hypothesis("a")], { a: 0.5 });
    expect(membersOf(readingsAt(analysis, 0), "b")).toBeUndefined();
  });
});

describe("readingsAt for the Clementi analysis", () => {
  const lastEvent = clementiSonatina.events.length - 1;
  const atTheEnd = readingsAt(clementiSonatina, lastEvent);

  it("ends with a best-supported reading that changes key to G major", () => {
    expect(atTheEnd.best.has("key-G")).toBe(true);
  });

  it("still offers C major to the end as another way of hearing the passage", () => {
    expect(roots(clementiSonatina, lastEvent)).toContain("key-C-on");
  });

  it("gathers the numerals of C major into the reading that stays in C major", () => {
    expect(membersOf(atTheEnd, "key-C-on")?.has("numeral-V-8")).toBe(true);
  });

  it("keeps to C major in the best-supported reading as measure 7 begins", () => {
    expect(readingsAt(clementiSonatina, 37).best.has("key-C-on")).toBe(true);
  });
});
