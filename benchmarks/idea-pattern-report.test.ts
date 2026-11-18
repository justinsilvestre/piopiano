import { describe, expect, it } from "vitest";
import { key } from "#state/harmonicAnalysis/patterns/chordForTest.ts";
import type { IdeaResult, MomentStanding } from "./idea-moments";
import type { PatternStanding } from "./idea-pattern";
import {
  ideaPatternLine,
  ideaPatternTable,
  isPatternUnnamed,
} from "./idea-pattern-report";

const result = (
  chordInHindsight: MomentStanding,
  pattern: readonly [PatternStanding, PatternStanding] | undefined,
): IdeaResult => ({
  idea: "CadentialSixFour",
  agreement: "Both",
  expert: "DCML",
  measure: 7,
  beat: 1,
  numeral: "Cad64",
  key: key("C"),
  atTheTime: {
    standing: "Preferred",
    likelihood: 1,
    appliedKeyHeard: undefined,
  },
  hindsight: {
    standing: chordInHindsight,
    likelihood: 1,
    appliedKeyHeard: undefined,
  },
  pattern:
    pattern === undefined
      ? undefined
      : { atTheTime: pattern[0], hindsight: pattern[1] },
});

const rows = [
  {
    kind: "Sonatas",
    results: [
      result("Preferred", ["MostLikely", "Named"]),
      result("Preferred", ["Named", "SetAside"]),
      result("NeverOpened", ["NeverNamed", "NeverNamed"]),
    ],
  },
];

describe("ideaPatternTable", () => {
  it("gives a row to each idea, kind, and agreement of the experts", () => {
    expect(ideaPatternTable(rows).split("\n")).toHaveLength(3);
  });

  it("writes the moments named before those most likely", () => {
    expect(ideaPatternTable(rows)).toContain(
      "| 3 | 2 (67%) | 1 (33%) | 1 (33%) | 0 (0%) |",
    );
  });

  it("counts the moments whose chord is offered while the idea is not named", () => {
    expect(ideaPatternTable(rows)).toContain(
      "| 0 (0%) | 1 (33%) | 0 (0%) / 1 (33%) |",
    );
  });

  it("leaves out the moments of an idea with no pattern of its own", () => {
    expect(
      ideaPatternTable([
        { kind: "Sonatas", results: [result("Preferred", undefined)] },
      ]).split("\n"),
    ).toHaveLength(2);
  });
});

describe("ideaPatternLine", () => {
  it("says where the idea's own pattern stands at a moment", () => {
    expect(ideaPatternLine(result("Preferred", ["Named", "SetAside"]))).toBe(
      "- m7 b1: cadential six-four Cad64 in C major (DCML; both experts): at the time named; in hindsight set aside.",
    );
  });
});

describe("isPatternUnnamed", () => {
  it("finds a pattern set aside in hindsight unnamed", () => {
    expect(isPatternUnnamed(result("Preferred", ["Named", "SetAside"]))).toBe(
      true,
    );
  });
});
