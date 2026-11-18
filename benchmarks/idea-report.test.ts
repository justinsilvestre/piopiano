import { describe, expect, it } from "vitest";
import { key } from "#state/harmonicAnalysis/patterns/chordForTest.ts";
import type { IdeaResult, MomentStanding } from "./idea-moments";
import { ideaLine, ideaTable } from "./idea-report";

const result = (
  atTheTime: MomentStanding,
  hindsight: MomentStanding,
): IdeaResult => ({
  idea: "Applied",
  agreement: "Both",
  expert: "DCML",
  measure: 12,
  beat: 3,
  numeral: "V7/V",
  key: key("C"),
  atTheTime: { standing: atTheTime, likelihood: 0, appliedKeyHeard: "Home" },
  hindsight: { standing: hindsight, likelihood: 0, appliedKeyHeard: "Other" },
  pattern: undefined,
});

const rows = [
  {
    kind: "Sonatas",
    results: [
      result("RankedBehind", "Preferred"),
      result("NeverOpened", "SetAside"),
    ],
  },
];

describe("ideaTable", () => {
  it("gives a row to each idea, kind, and agreement of the experts", () => {
    expect(ideaTable(rows).split("\n")).toHaveLength(3);
  });

  it("writes the moments offered at the time and in hindsight before those preferred", () => {
    expect(ideaTable(rows)).toContain(
      "| 2 | 1 (50%) | 1 (50%) | 0 (0%) | 1 (50%) |",
    );
  });

  it("writes the key the engine prefers at an applied chord", () => {
    expect(ideaTable(rows)).toContain("2 / 0 / 0");
  });
});

describe("ideaLine", () => {
  it("says where the engine leaves the expert's reading at a moment", () => {
    expect(ideaLine(result("NeverOpened", "SetAside"))).toBe(
      "- m12 b3: applied chord V7/V in C major (DCML; both experts): at the time never opened; in hindsight set aside.",
    );
  });
});
