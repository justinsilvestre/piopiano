import { describe, expect, it } from "vitest";
import { summedRetentions } from "./reading-retention";
import { labelRetentionCells, retentionTable } from "./retention-report";

const layer = { kept: 0.5, likelihood: 0.25, readings: 2 };
const retention = { time: 1, key: layer, chord: layer };

describe("retentionTable", () => {
  it("gives a row per piece and a total", () => {
    expect(
      retentionTable(
        [{ name: "piece", retentions: undefined }],
        summedRetentions([]),
      ).split("\n"),
    ).toHaveLength(4);
  });

  it("writes the kept share, the average likelihood, and the readings per moment", () => {
    expect(
      retentionTable([], { hindsight: retention, atTheTime: retention }),
    ).toContain("50.0% | 0.25 | 2.00");
  });
});

describe("labelRetentionCells", () => {
  it("writes the key's and the chord's kept share and likelihood", () => {
    expect(labelRetentionCells(retention)).toBe("50.0% | 0.25 | 50.0% | 0.25");
  });
});
