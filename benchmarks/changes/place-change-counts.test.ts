import { describe, expect, it } from "vitest";
import { countsTable } from "./place-change-counts";
import type { PlaceChange } from "./place-changes";

const change = (more: Partial<PlaceChange> = {}): PlaceChange => ({
  piece: "Mozart K1/1",
  kind: "Mozart",
  isShared: true,
  layer: "Chord",
  change: "Lost",
  partings: ["NotPreferred", "Dropped"],
  where: "m8 b1",
  length: 0.5,
  window: [7, 7.5],
  reading: "V in C major",
  named: "V in C major",
  heard: ["G Major (V)", "E Minor (iii)"],
  unmet: [],
  ...more,
});

describe("countsTable", () => {
  it("gives the places and their length in whole notes by kind of piece", () => {
    expect(
      countsTable([change(), change({ length: 1 })], ["Mozart", "Bach"]),
    ).toContain("| Chord | Lost | 2 (1.5 wn) | – | 2 (1.5 wn) |");
  });

  it("gives cadences as a count of places", () => {
    expect(
      countsTable(
        [change({ layer: "Cadence", length: undefined })],
        ["Mozart"],
      ),
    ).toContain("| Cadence | Lost | 1 | 1 |");
  });

  it("says so where no place changed", () => {
    expect(countsTable([], ["Mozart"])).toBe("No place changed.");
  });
});
