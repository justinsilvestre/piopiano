import { describe, expect, it } from "vitest";
import type { Analysis, Hypothesis } from "#state/harmonicAnalysis/analysis.ts";
import {
  because,
  emerged,
  from,
  heard,
} from "#state/harmonicAnalysis/authoring.ts";
import { beliefsAt } from "#state/harmonicAnalysis/belief.ts";
import { rankFinder } from "#state/harmonicAnalysis/beliefRank.ts";

const passage = {
  title: "",
  composer: "",
  excerpt: "",
  musicXml: "",
  firstMeasureNumber: 1,
  measureLength: 1,
  beatLength: 0.25,
  length: 1,
};

const key = (id: string, rivals: readonly string[] = []): Hypothesis => ({
  id,
  layer: "Key",
  label: id,
  claim: "",
  rivals,
});

/** An analysis weighed by hand, of one event that proposes keys with the given weights, each a rival of every other. */
function weighed(weights: Readonly<Record<string, number>>): Analysis {
  const ids = Object.keys(weights);
  return {
    ...passage,
    events: [
      heard(
        0,
        "",
        ...ids.map((id) =>
          emerged(id, from(1, 1), because("Continuity", weights[id] ?? 0, "")),
        ),
      ),
    ],
    hypotheses: ids.map((id) =>
      key(
        id,
        ids.filter((other) => other !== id),
      ),
    ),
  };
}

/** An analysis that works out likelihoods, of one event that proposes keys with the given likelihoods, none a rival of another. */
function workedOut(likelihoods: Readonly<Record<string, number>>): Analysis {
  const ids = Object.keys(likelihoods);
  return {
    ...passage,
    events: [
      {
        ...heard(
          0,
          "",
          ...ids.map((id) => ({
            ...emerged(id, from(1, 1)),
            standing: "Live" as const,
          })),
        ),
        likelihoods: new Map(Object.entries(likelihoods)),
      },
    ],
    hypotheses: ids.map((id) => key(id)),
  };
}

function rankOf(analysis: Analysis, id: string) {
  const belief = beliefsAt(analysis, 0).find(
    (each) => each.hypothesis.id === id,
  );
  return belief && rankFinder(analysis, 0)(belief);
}

describe("rankFinder", () => {
  describe("in an analysis weighed by hand", () => {
    const analysis = weighed({ home: 0.5, near: 0.4, mid: 0.25, far: 0.1 });

    it("finds a reading of the most likely way of hearing the passage the most likely", () => {
      expect(rankOf(analysis, "home")).toBe("MostLikely");
    });

    it("finds a reading with most of its likeliest rival's support close", () => {
      expect(rankOf(analysis, "near")).toBe("Close");
    });

    it("finds a reading with about half of its likeliest rival's support behind", () => {
      expect(rankOf(analysis, "mid")).toBe("Behind");
    });

    it("finds a reading with little of its likeliest rival's support far behind", () => {
      expect(rankOf(analysis, "far")).toBe("FarBehind");
    });

    it("finds a reading with little support the most likely when nothing competes with it", () => {
      expect(rankOf(weighed({ alone: 0.2 }), "alone")).toBe("MostLikely");
    });
  });

  describe("in an analysis that works out likelihoods", () => {
    it("measures a reading outside the most likely way of hearing against full likelihood, though it has no rivals", () => {
      const analysis: Analysis = {
        ...workedOut({ home: 1, numeral: 0.5 }),
        hypotheses: [
          key("home"),
          key("away", ["home"]),
          { ...key("numeral"), dependsOn: ["away"] },
        ],
      };
      expect(rankOf(analysis, "numeral")).toBe("Behind");
    });
  });
});
