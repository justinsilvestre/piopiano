import { describe, expect, it } from "vitest";
import { summaryTable } from "./agreement-report";
import { totalsOf } from "./agreement-totals";

const failed = {
  name: "piece",
  events: 3,
  labels: 2,
  totals: undefined,
  retentions: undefined,
  failure: "stopped",
};

const agreeing = {
  ...failed,
  totals: {
    time: 4,
    key: 3,
    root: 2,
    chord: 1,
    inversion: 1,
    inversionOf: 2,
  },
  failure: undefined,
};

describe("summaryTable", () => {
  it("gives a row per line and a total", () => {
    expect(summaryTable([failed], totalsOf([])).split("\n")).toHaveLength(4);
  });

  it("says why a piece has no totals", () => {
    expect(summaryTable([failed], totalsOf([]))).toContain("failed: stopped");
  });

  it("writes each figure as a share of time, the inversion out of the time it is settled", () => {
    expect(summaryTable([agreeing], totalsOf([]))).toContain(
      "| 75.0% | 50.0% | 25.0% | 50.0% |",
    );
  });
});
