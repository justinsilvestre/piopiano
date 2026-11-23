import { describe, expect, it } from "vitest";
import {
  groupHeard,
  groupsAnalysis,
} from "#state/page/harmonicAnalysisGroupsForTest.ts";
import { markRankOf, marksOf } from "#state/page/harmonicAnalysisMarks.ts";

describe("marksOf", () => {
  const [mark] = marksOf(
    groupsAnalysis,
    [groupHeard("from-beat-2")],
    () => "MostLikely",
    () => "Plain",
  );

  it("places a mark where the other beginning is", () => {
    expect(mark?.time).toBe(0.25);
  });

  it("says where the group may begin instead and how likely that is", () => {
    expect(mark?.sentence).toBe(
      "This group may begin here instead, at measure 1, beat 2. Nearly as likely.",
    );
  });
});

describe("markRankOf", () => {
  it("calls another beginning nearly as likely at best", () => {
    expect(markRankOf("MostLikely")).toBe("Close");
  });

  it("keeps a lower rank as it is", () => {
    expect(markRankOf("Behind")).toBe("Behind");
  });
});
