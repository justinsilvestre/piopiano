import { describe, expect, it } from "vitest";
import type { Rankings } from "#state/harmonicAnalysis/engine/engine.ts";
import {
  chordForTest,
  keyForTest,
} from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import { isShownAt, likelihoodAt } from "./shown-at";

const noDetour = { keptBefore: 0, own: [], rejoinsAt: 0 };

/**
 * Keys: "home" taken by the best path up to event 4 and far behind after it, and "near" a little behind throughout.
 * Chords: "g" taken throughout.
 */
const rankings: Rankings = {
  Key: {
    best: [
      { id: "home", from: 0, to: 4 },
      { id: "away", from: 4, to: 8 },
    ],
    alternatives: [{ id: "near", shortfall: 3, detour: noDetour }],
    margin: 6,
    shortfallsByPlace: new Map([
      [
        "home",
        [
          { from: 0, to: 4, shortfall: 0 },
          { from: 4, to: 8, shortfall: 10 },
        ],
      ],
      ["near", [{ from: 0, to: 8, shortfall: 3 }]],
    ]),
  },
  Chord: { best: [{ id: "g", from: 0, to: 8 }], alternatives: [], margin: 2 },
};

const reading = {
  rankings,
  likelihoods: new Map([
    ["home", 1],
    ["near", 0.5],
    ["g", 1],
    ["e", 0.4],
  ]),
};

describe("isShownAt", () => {
  it("shows a key where the best path takes it", () => {
    expect(isShownAt(reading, keyForTest("home", [0, 8]), 2)).toBe(true);
  });

  it("does not show a key where it falls beyond its margin", () => {
    expect(isShownAt(reading, keyForTest("home", [0, 8]), 5)).toBe(false);
  });

  it("does not show a key outside its span", () => {
    expect(isShownAt(reading, keyForTest("near", [0, 4]), 5)).toBe(false);
  });

  it("shows a live chord the ranking does not hold", () => {
    expect(isShownAt(reading, chordForTest("e", [0, 8]), 5)).toBe(true);
  });

  it("does not show a chord set aside", () => {
    const setAside = { ...chordForTest("e", [0, 8]), status: "Unlikely" };
    expect(isShownAt(reading, setAside as never, 5)).toBe(false);
  });
});

describe("likelihoodAt", () => {
  it("gives a key full likelihood where the best path takes it", () => {
    expect(likelihoodAt(reading, keyForTest("home", [0, 8]), 2)).toBe(1);
  });

  it("gives a key the likelihood of its shortfall at the place", () => {
    expect(likelihoodAt(reading, keyForTest("home", [0, 8]), 5)).toBe(0.18);
  });

  it("gives a chord its single likelihood", () => {
    expect(likelihoodAt(reading, chordForTest("e", [0, 8]), 5)).toBe(0.4);
  });
});
