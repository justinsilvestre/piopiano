import { describe, expect, it } from "vitest";
import {
  bassForTest,
  keyForTest,
} from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { readingAt } from "../readings/reading-standing";
import {
  type BassReading,
  bassNoteTakenAt,
  bassStandingOf,
} from "./bass-standing";

const C = 0;
const E = 4;
const NOTES = [C, E].map((pitchClass) => ({
  pitchClass,
  midi: 48 + pitchClass,
  spelling: { letter: pitchClass === C ? "C" : "E", alter: 0 },
}));

const bassOn = (
  id: string,
  noteId: number,
  status: "Open" | "Unlikely" = "Open",
): Hypothesis => ({ ...bassForTest(id, [0, undefined]), noteId, status });

/** The bass on C taken; the other hypotheses given are in the map, but not on the best path. */
function readingWith(...others: readonly Hypothesis[]): BassReading {
  const hypotheses = [
    keyForTest("k", [0, undefined]),
    bassOn("taken", 0),
    ...others,
  ];
  const snapshot = {
    hypotheses: new Map(hypotheses.map((each) => [each.id, each])),
    likelihoods: new Map<string, number>(),
    rankings: {
      Bass: {
        best: [{ id: "taken", from: 0, to: 4 }],
        alternatives: [],
        margin: 2,
      },
    },
  };
  return {
    ...readingAt(snapshot),
    heard: { observations: { notes: NOTES } },
  };
}

describe("bassStandingOf", () => {
  it("is taken where the bass the way of hearing takes is on the pitch class", () => {
    expect(bassStandingOf(readingWith(), 1, C)).toBe("Taken");
  });

  it("is ranked behind where a live bass hypothesis on the pitch class is not taken", () => {
    expect(bassStandingOf(readingWith(bassOn("other", 1)), 1, E)).toBe(
      "RankedBehind",
    );
  });

  it("is set aside where only a bass hypothesis that is not live is on the pitch class", () => {
    expect(
      bassStandingOf(readingWith(bassOn("other", 1, "Unlikely")), 1, E),
    ).toBe("SetAside");
  });

  it("is never opened where no bass hypothesis is on the pitch class", () => {
    expect(bassStandingOf(readingWith(), 1, E)).toBe("NeverOpened");
  });

  it("is a missing member where there is no pitch class to look for", () => {
    expect(bassStandingOf(readingWith(), 1, undefined)).toBe("MissingMember");
  });
});

describe("bassNoteTakenAt", () => {
  it("is the note of the bass hypothesis the way of hearing takes", () => {
    expect(bassNoteTakenAt(readingWith(), 1)?.pitchClass).toBe(C);
  });

  it("is nothing where the way of hearing takes no bass", () => {
    expect(bassNoteTakenAt(readingWith(), 9)).toBeUndefined();
  });
});
