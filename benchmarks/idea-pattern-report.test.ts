import { describe, expect, it } from "vitest";
import { key } from "#state/harmonicAnalysis/patterns/chordForTest.ts";
import type { IdeaResult, MomentStanding } from "./idea-moments";
import type { PatternStanding } from "./idea-pattern";
import {
  ideaPatternLine,
  ideaPatternTable,
  isPatternUnoffered,
} from "./idea-pattern-report";

type Standings = readonly [PatternStanding, PatternStanding];

const result = (
  chordInHindsight: MomentStanding,
  pattern: Standings | undefined,
  byFirstEvent: Standings | undefined = pattern,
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
    pattern === undefined || byFirstEvent === undefined
      ? undefined
      : {
          atTheTime: pattern[0],
          hindsight: pattern[1],
          byFirstEvent: {
            atTheTime: byFirstEvent[0],
            hindsight: byFirstEvent[1],
          },
        },
});

const rows = [
  {
    kind: "Sonatas",
    results: [
      result("Preferred", ["Preferred", "Offered"]),
      result("Preferred", ["Offered", "SetAside"]),
      result("NeverOpened", ["NeverOffered", "NeverOffered"]),
    ],
  },
];

describe("ideaPatternTable", () => {
  it("gives a row to each idea, kind, and agreement of the experts", () => {
    expect(ideaPatternTable(rows).split("\n")).toHaveLength(3);
  });

  it("writes the moments offered before those preferred", () => {
    expect(ideaPatternTable(rows)).toContain(
      "| 3 | 2 (67%) | 1 (33%) | 1 (33%) | 0 (0%) |",
    );
  });

  it("counts the moments offered at the time and dropped since", () => {
    expect(ideaPatternTable(rows)).toContain("| 0 (0%) | 1 (33%) | 1 (33%) |");
  });

  it("counts the moments whose chord is offered while the idea is not", () => {
    expect(ideaPatternTable(rows)).toContain(
      "| 1 (33%) | 1 (33%) | 0 (0%) / 1 (33%) |",
    );
  });

  it("counts the moments offered only after the label's first event", () => {
    expect(
      ideaPatternTable([
        {
          kind: "Sonatas",
          results: [
            result(
              "Preferred",
              ["Offered", "Offered"],
              ["NeverOffered", "Offered"],
            ),
            result("Preferred", ["Offered", "Offered"]),
          ],
        },
      ]),
    ).toMatch(/\| 1 \(50%\) \/ 0 \(0%\) \|$/);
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
    expect(ideaPatternLine(result("Preferred", ["Offered", "SetAside"]))).toBe(
      "- m7 b1: cadential six-four Cad64 in C major (DCML; both experts): at the time offered, not preferred; in hindsight set aside.",
    );
  });
});

describe("isPatternUnoffered", () => {
  it("finds a pattern set aside in hindsight not offered", () => {
    expect(
      isPatternUnoffered(result("Preferred", ["Offered", "SetAside"])),
    ).toBe(true);
  });
});
