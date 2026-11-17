import { describe, expect, it } from "vitest";
import type { Ranking } from "#state/harmonicAnalysis/analysis.ts";
import {
  chordForTest,
  keyForTest,
} from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import {
  isLeftBy,
  keepsKeyOpen,
  openedKeys,
} from "#state/harmonicAnalysis/engine/keyHypotheses.ts";
import { heardUpTo } from "#state/harmonicAnalysis/observations/heard.ts";
import { observe } from "#state/harmonicAnalysis/observations/observations.ts";
import {
  stepsOf,
  type TestEvent,
} from "#state/harmonicAnalysis/observations/passageForTest.ts";

/** C-major triads struck on three beats in turn. */
const tonicChords: readonly TestEvent[] = [0, 0.25, 0.5].map((at) => ({
  at,
  notes: ["C4", "E4", "G4"].map((name) => ({ name, length: 0.25 })),
}));

/** The ids of the keys a C-major chord struck at the third event opens, while C major has been heard since the first. */
function keysOpenedAgain(isLeft: (id: string) => boolean): readonly string[] {
  const heard = heardUpTo(observe(stepsOf(tonicChords)), 2);
  const hypotheses = new Map([
    ["key:0:C", keyForTest("key:0:C", [0, undefined])],
  ]);
  const chord = chordForTest("chord:2:C", [2, undefined]);
  return openedKeys(
    heard,
    [chord],
    hypotheses,
    keepsKeyOpen(heard, hypotheses, isLeft),
  ).map((each) => each.id);
}

describe("openedKeys", () => {
  it("opens no second hypothesis of a key the best path is still in", () => {
    expect(keysOpenedAgain(() => false)).not.toContain("key:2:C");
  });

  it("opens the key again where the best path has left it", () => {
    expect(keysOpenedAgain((id) => id === "key:0:C")).toContain("key:2:C");
  });
});

const noDetour = { keptBefore: 0, own: [], rejoinsAt: 0 };

/** Keys after event 7: the best path takes "home" up to event 4 and "away" after it; "early" falls far behind from event 3, and "near" stays close. */
const keyRanking: Ranking = {
  best: [
    { id: "home", from: 0, to: 4 },
    { id: "away", from: 4, to: 8 },
  ],
  alternatives: [
    { id: "early", shortfall: 0, detour: noDetour },
    { id: "near", shortfall: 1, detour: noDetour },
  ],
  margin: 6,
  shortfallsByPlace: new Map([
    [
      "early",
      [
        { from: 0, to: 3, shortfall: 0 },
        { from: 3, to: 8, shortfall: 20 },
      ],
    ],
    ["near", [{ from: 0, to: 8, shortfall: 1 }]],
  ]),
};

describe("isLeftBy", () => {
  it("finds a key left where the best path has moved on from it", () => {
    expect(isLeftBy(keyRanking, "home", 7)).toBe(true);
  });

  it("finds the key the best path is in not left", () => {
    expect(isLeftBy(keyRanking, "away", 7)).toBe(false);
  });

  it("finds a key left where it falls beyond the margin at the event", () => {
    expect(isLeftBy(keyRanking, "early", 7)).toBe(true);
  });

  it("finds a key not left where it is within the margin at the event", () => {
    expect(isLeftBy(keyRanking, "near", 7)).toBe(false);
  });

  it("finds a key left where it falls beyond the margin, though it is held offered there", () => {
    const held: Ranking = {
      ...keyRanking,
      heldByPlace: new Map([["early", [{ from: 3, to: 8 }]]]),
    };
    expect(isLeftBy(held, "early", 7)).toBe(true);
  });

  it("finds no key left before any ranking of keys", () => {
    expect(isLeftBy(undefined, "home", 7)).toBe(false);
  });
});
