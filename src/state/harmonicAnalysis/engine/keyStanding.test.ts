import { describe, expect, it } from "vitest";
import type { Ranking } from "#state/harmonicAnalysis/analysis.ts";
import { keyForTest } from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import {
  isKeyHeardAt,
  keyStandingOf,
} from "#state/harmonicAnalysis/engine/keyStanding.ts";

const noDetour = { keptBefore: 0, own: [], rejoinsAt: 0 };

/**
 * Keys over events 0 to 8: "home" taken by the best path up to event 4 and far behind after it,
 * "away" taken from event 4, "near" a little behind throughout, and "proof" far behind throughout, kept although beyond the margin.
 */
const ranking: Ranking = {
  best: [
    { id: "home", from: 0, to: 4 },
    { id: "away", from: 4, to: 8 },
  ],
  alternatives: [
    { id: "near", shortfall: 2, detour: noDetour },
    { id: "proof", shortfall: 20, detour: noDetour },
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
    ["away", [{ from: 4, to: 8, shortfall: 0 }]],
    ["near", [{ from: 0, to: 8, shortfall: 2 }]],
    ["proof", [{ from: 0, to: 8, shortfall: 20 }]],
  ]),
};

const home = keyForTest("home", [0, undefined]);

describe("isKeyHeardAt", () => {
  it("hears a key within the margin of keys at the event", () => {
    expect(isKeyHeardAt(ranking, keyForTest("near", [0, undefined]), 5)).toBe(
      true,
    );
  });

  it("does not hear a key beyond the margin at the event", () => {
    expect(isKeyHeardAt(ranking, home, 5)).toBe(false);
  });

  it("hears a key where the best path takes it", () => {
    expect(isKeyHeardAt(ranking, home, 2)).toBe(true);
  });

  it("hears a key held offered where the music is away from it by an unconfirmed change", () => {
    const held = {
      ...ranking,
      heldByPlace: new Map([["home", [{ from: 4, to: 8 }]]]),
    };
    expect(isKeyHeardAt(held, home, 5)).toBe(true);
  });

  it("hears a key kept although beyond the margin throughout, as the old key awaiting proof is", () => {
    expect(isKeyHeardAt(ranking, keyForTest("proof", [0, undefined]), 5)).toBe(
      true,
    );
  });

  it("does not hear a key set aside by its status", () => {
    const unlikely = {
      ...keyForTest("near", [0, undefined]),
      status: "Unlikely" as const,
    };
    expect(isKeyHeardAt(ranking, unlikely, 5)).toBe(false);
  });

  it("hears a live key before any ranking of keys", () => {
    expect(isKeyHeardAt(undefined, home, 5)).toBe(true);
  });
});

describe("keyStandingOf", () => {
  const hypotheses = new Map([["home", home]]);
  const before: Ranking = {
    ...ranking,
    shortfallsByPlace: new Map([["home", [{ from: 0, to: 8, shortfall: 0 }]]]),
  };

  it("names a key whose standing moved", () => {
    expect([
      ...keyStandingOf(before, ranking, hypotheses).moved.keys(),
    ]).toEqual(["home"]);
  });

  it("gives the events at which the key's standing moved", () => {
    expect(keyStandingOf(before, ranking, hypotheses).movedRanges).toEqual([
      [4, 7],
    ]);
  });

  it("names no key where the standings are the same", () => {
    expect(keyStandingOf(ranking, ranking, hypotheses).moved.size).toBe(0);
  });
});
