import { describe, expect, it } from "vitest";
import {
  dependentIdsAt,
  groundIdsAt,
  hasSnapshots,
  hypothesesOf,
  hypothesisOf,
  likelihoodsAt,
  rankingsAt,
  rivalIdsOf,
  snapshotAt,
} from "#state/harmonicAnalysis/analysis.ts";
import {
  deltaOf,
  describedForTest,
  rankingDeltaOf,
  recordOf,
  segment,
} from "#state/harmonicAnalysis/record/analysisDeltaForTest.ts";
import { analysisOfRecord } from "#state/harmonicAnalysis/record/analysisOfRecord.ts";

const passage = { title: "", composer: "", excerpt: "", musicXml: "" };

/**
 * An analysis of a record's first two events, read after a third is recorded: a line described at the first event and again at the third,
 * a numeral resting on it from the second, and a key that arrives at the third, competing with the numeral and resting on the line.
 */
function earlierAnalysis() {
  const record = recordOf(
    deltaOf({
      described: [describedForTest("line", "Melody", "C")],
      rankings: { Key: rankingDeltaOf(0, segment("line", 0, 1)) },
    }),
    deltaOf({
      described: [describedForTest("numeral", "Function")],
      resting: [["numeral", ["line"]]],
      held: {
        hypotheses: [],
        likelihoods: [["numeral", 0.5]],
        expectations: [],
      },
    }),
  );
  const analysis = analysisOfRecord(passage, record);
  record.append(lateDelta());
  return analysis;
}

function lateDelta() {
  return deltaOf({
    described: [
      describedForTest("line", "Melody", "C E"),
      describedForTest("key"),
    ],
    resting: [
      ["numeral", undefined],
      ["key", ["line"]],
    ],
    rivals: [["key", "numeral"]],
  });
}

describe("analysisOfRecord", () => {
  it("takes the notes from the record's observations", () => {
    expect(earlierAnalysis().notes?.length).toBe(4);
  });

  it("takes the events recorded when it is made", () => {
    expect(earlierAnalysis().events.length).toBe(2);
  });
});

describe("the accessors of an analysis read from a record", () => {
  it("list the hypotheses described by its last event", () => {
    expect(hypothesesOf(earlierAnalysis()).map(({ id }) => id)).toEqual([
      "line",
      "numeral",
    ]);
  });

  it("describe a hypothesis as it stood after its last event", () => {
    expect(hypothesisOf(earlierAnalysis(), "line")?.label).toBe("C");
  });

  it("give a hypothesis what it rests on after its last event", () => {
    expect(hypothesisOf(earlierAnalysis(), "numeral")?.dependsOn).toEqual([
      "line",
    ]);
  });

  it("know no hypothesis described after its last event", () => {
    expect(hypothesisOf(earlierAnalysis(), "key")).toBeUndefined();
  });

  it("leave out rivals found after its last event", () => {
    expect(rivalIdsOf(earlierAnalysis(), "numeral")).toEqual([]);
  });

  it("read what a hypothesis rests on no later than its last event", () => {
    expect(groundIdsAt(earlierAnalysis(), 2, "numeral")).toEqual(["line"]);
  });

  it("read what rests on a hypothesis no later than its last event", () => {
    expect(dependentIdsAt(earlierAnalysis(), 2, "line")).toEqual(["numeral"]);
  });

  it("give the rankings among the hypotheses shown", () => {
    expect(rankingsAt(earlierAnalysis(), 0)?.Key?.best).toEqual([
      segment("line", 0, 1),
    ]);
  });

  it("give no rankings after its last event", () => {
    expect(rankingsAt(earlierAnalysis(), 2)).toBeUndefined();
  });

  it("give the likelihoods after an event", () => {
    expect(likelihoodsAt(earlierAnalysis(), 1)?.get("numeral")).toBe(0.5);
  });

  it("give a snapshot for each of its events", () => {
    expect(snapshotAt(earlierAnalysis(), 1)?.heard.eventIndex).toBe(1);
  });

  it("give no snapshot after its last event", () => {
    expect(snapshotAt(earlierAnalysis(), 2)).toBeUndefined();
  });

  it("have snapshots", () => {
    expect(hasSnapshots(earlierAnalysis())).toBe(true);
  });
});
