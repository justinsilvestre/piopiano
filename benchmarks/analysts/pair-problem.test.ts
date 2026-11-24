import { describe, expect, it } from "vitest";
import type { Pair, Piece } from "./analyst-pieces";
import { summedPairTotals } from "./analyst-totals";
import { pairProblemOf } from "./pair-problem";

const pair = (misalignment?: string): Pair => ({
  files: ["analysis.txt", "analysis_DT.txt"],
  kind: "DCML–DT",
  spans: [],
  totals: summedPairTotals([]),
  misalignment,
  shift: undefined,
});

const piece = (
  pairs: readonly Pair[],
  leftOut: Piece["leftOut"] = [],
): Piece => ({
  name: "K1",
  fileName: "K1",
  measures: 8,
  timeSignature: "4/4",
  themeEnd: undefined,
  sources: [],
  leftOut,
  pairs,
});

const FILES = ["analysis_DT.txt", "analysis.txt"];

describe("pairProblemOf", () => {
  it("finds nothing wrong with a pair the analyst benchmark counts", () => {
    expect(pairProblemOf(piece([pair()]), FILES)).toBeUndefined();
  });

  it("says why a pair taken to be misaligned is left out", () => {
    expect(pairProblemOf(piece([pair("roots agree for 30%")]), FILES)).toBe(
      "the two analyses look misaligned with each other: roots agree for 30%",
    );
  });

  it("says why a pair that is not independent is left out", () => {
    expect(
      pairProblemOf(
        piece(
          [],
          [{ files: ["analysis.txt", "analysis_DT.txt"], reason: "copies" }],
        ),
        FILES,
      ),
    ).toBe("the two analyses are not independent: copies");
  });
});
