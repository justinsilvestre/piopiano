import { describe, expect, it } from "vitest";
import type { PhraseFigures, PhraseResult } from "./phrase-figures";
import { phraseLevelSections } from "./phrase-level-report";

const phrase = (overrides: Partial<PhraseResult>): PhraseResult => ({
  where: "m1 b1 to m4 b1",
  cadence: true,
  atTheTime: "Named",
  hindsight: "MostLikely",
  goalAtTheTime: true,
  goalInHindsight: true,
  ...overrides,
});

const NEVER = phrase({ atTheTime: "NeverNamed", hindsight: "NeverNamed" });

const figures: PhraseFigures = {
  expert: "DCML",
  minutes: 2,
  references: [
    phrase({}),
    phrase({
      hindsight: "NeverNamed",
      overlap: {
        startAtTheTime: false,
        startInHindsight: false,
        afterGoalInHindsight: true,
      },
    }),
  ],
  falseInHindsight: ["m6 b1"],
  levels: [
    {
      level: 1,
      references: [NEVER, NEVER],
      falseInHindsight: [],
      goalsInHindsight: 0,
    },
    {
      level: 2,
      references: [phrase({}), phrase({ hindsight: "NeverNamed" })],
      falseInHindsight: ["m6 b1"],
      goalsInHindsight: 2,
    },
  ],
  bestLevel: 2,
  triples: { reference: 16, estimate: 12, shared: 6 },
};

const sections = () =>
  phraseLevelSections([{ kind: "Sonatas", figures: [figures] }]);

describe("phraseLevelSections", () => {
  it("gives a row to each level and to the best-matching one", () => {
    expect(sections()[2]?.split("\n")).toHaveLength(5);
  });

  it("reads the best-matching level's phrases", () => {
    expect(sections()[2]).toContain(
      "| Sonatas | DCML | with the expert's cadence | best-matching level | 2 | 2 (100%) / 1 (50%) |",
    );
  });

  it("counts the pieces where each level matches best", () => {
    expect(sections()[5]).toContain(
      "| Sonatas | DCML | level 2 | 1 | 0.50 | 1 |",
    );
  });

  it("writes the mean L-precision, L-recall and L-measure", () => {
    expect(sections()[8]).toContain(
      "| Sonatas | DCML | 1 | 0.500 | 0.375 | 0.429 |",
    );
  });

  it("counts the phrases begun after the goal instead", () => {
    expect(sections()[11]).toContain("| 1 (100%) |");
  });
});
