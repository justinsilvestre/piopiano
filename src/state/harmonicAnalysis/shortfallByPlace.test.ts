import { describe, expect, it } from "vitest";
import type { Ranking } from "#state/harmonicAnalysis/analysis.ts";
import {
  isOutrankedAt,
  placesOf,
  shortfallAt,
} from "#state/harmonicAnalysis/shortfallByPlace.ts";

const noDetour = { keptBefore: 0, own: [], rejoinsAt: 0 };

/** Keys: "home" taken by the best path up to event 4 and far behind after it, "away" behind before event 4 and taken after it, "far" kept as an alternative though far behind throughout. */
const ranking: Ranking = {
  best: [
    { id: "home", from: 0, to: 4 },
    { id: "away", from: 4, to: 8 },
  ],
  alternatives: [
    { id: "near", shortfall: 1, detour: noDetour },
    { id: "far", shortfall: 9, detour: noDetour },
  ],
  margin: 6,
  shortfallsByPlace: new Map([
    [
      "home",
      [
        { from: 0, to: 4, shortfall: 0 },
        { from: 4, to: 8, shortfall: 10 },
      ],
    ],
    [
      "away",
      [
        { from: 2, to: 4, shortfall: 3 },
        { from: 4, to: 8, shortfall: 0 },
      ],
    ],
    ["far", [{ from: 0, to: 8, shortfall: 9 }]],
  ]),
};

describe("shortfallAt", () => {
  it("gives nothing where the best path takes the hypothesis", () => {
    expect(shortfallAt(ranking, "home", 2)).toBe(0);
  });

  it("gives the shortfall of the run at the place", () => {
    expect(shortfallAt(ranking, "home", 5)).toBe(10);
  });

  it("gives the first run's shortfall before the runs begin", () => {
    expect(shortfallAt(ranking, "away", 1)).toBe(3);
  });

  it("gives the last run's shortfall after the runs end", () => {
    expect(shortfallAt(ranking, "home", 9)).toBe(10);
  });

  it("gives the single shortfall of a hypothesis without runs", () => {
    expect(shortfallAt(ranking, "near", 5)).toBe(1);
  });

  it("gives nothing for a hypothesis on the best path without runs", () => {
    expect(
      shortfallAt({ ...ranking, shortfallsByPlace: undefined }, "home", 6),
    ).toBe(0);
  });

  it("gives undefined for a hypothesis the ranking does not hold", () => {
    expect(shortfallAt(ranking, "gone", 5)).toBeUndefined();
  });
});

describe("isOutrankedAt", () => {
  it("finds a hypothesis outranked where it falls beyond the margin", () => {
    expect(isOutrankedAt(ranking, "home", 5)).toBe(true);
  });

  it("finds a hypothesis not outranked where it is within the margin", () => {
    expect(isOutrankedAt(ranking, "away", 3)).toBe(false);
  });

  it("finds a hypothesis kept as an alternative beyond the margin outranked nowhere", () => {
    expect(isOutrankedAt(ranking, "far", 5)).toBe(false);
  });

  it("finds a hypothesis the ranking does not hold outranked nowhere", () => {
    expect(isOutrankedAt(ranking, "gone", 5)).toBe(false);
  });
});

describe("placesOf", () => {
  it("divides a hypothesis's span where the best path takes it up or leaves it and where its shortfall changes", () => {
    expect(placesOf(ranking, "home")).toEqual([
      { from: 0, to: 4, shortfall: 0, isTaken: true, isOutranked: false },
      { from: 4, to: 8, shortfall: 10, isTaken: false, isOutranked: true },
    ]);
  });

  it("finds a hypothesis kept as an alternative beyond the margin outranked at no place", () => {
    expect(placesOf(ranking, "far")).toEqual([
      { from: 0, to: 8, shortfall: 9, isTaken: false, isOutranked: false },
    ]);
  });

  it("gives no places for a hypothesis without runs", () => {
    expect(placesOf(ranking, "near")).toBeUndefined();
  });
});
