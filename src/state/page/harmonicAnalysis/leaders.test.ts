import { describe, expect, it } from "vitest";
import type { Belief } from "#state/harmonicAnalysis/belief.ts";
import type { Rank } from "#state/harmonicAnalysis/beliefRank.ts";
import { standsAhead } from "#state/page/harmonicAnalysis/leaders.ts";

function belief(id: string, likelihood: number, fit: number): Belief {
  return {
    hypothesis: { id, layer: "Phrase", label: "Phrase", claim: "" },
    span: { start: 0, end: undefined },
    standing: "Live",
    likelihood,
    shortfall: undefined,
    fit,
    emergedAt: 0,
  };
}

function rankedBy(
  ranks: Readonly<Record<string, Rank>>,
): (each: Belief) => Rank {
  return (each) => ranks[each.hypothesis.id] ?? "MostLikely";
}

describe("standsAhead", () => {
  describe("when two rivals are as likely", () => {
    const fitsBetter = belief("fits-better", 1, 1);
    const fitsWorse = belief("fits-worse", 1, 0.5);

    it("puts the rival its word calls likelier ahead, though it fits worse", () => {
      expect(
        standsAhead(
          fitsWorse,
          fitsBetter,
          rankedBy({ "fits-worse": "MostLikely", "fits-better": "Close" }),
        ),
      ).toBe(true);
    });

    it("puts the rival that fits better ahead where both share a word", () => {
      expect(standsAhead(fitsBetter, fitsWorse, rankedBy({}))).toBe(true);
    });
  });

  it("leaves a likelier rival behind where its word calls it less likely", () => {
    expect(
      standsAhead(
        belief("likelier", 1, 1),
        belief("less-likely", 0.5, 1),
        rankedBy({ likelier: "Behind", "less-likely": "MostLikely" }),
      ),
    ).toBe(false);
  });
});
