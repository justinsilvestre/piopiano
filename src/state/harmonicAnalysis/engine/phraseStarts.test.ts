import { describe, expect, it } from "vitest";
import { chordForTest } from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import type { CadenceHypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { phraseStarts } from "#state/harmonicAnalysis/engine/phraseStarts.ts";
import { heardUpTo } from "#state/harmonicAnalysis/observations/heard.ts";
import { observe } from "#state/harmonicAnalysis/observations/observations.ts";
import { stepsOf } from "#state/harmonicAnalysis/observations/passageForTest.ts";

/** Two half notes in each measure of 4/4, so that event 2m begins measure m + 1. */
const heard = heardUpTo(
  observe(
    stepsOf(
      Array.from({ length: 48 }, (_, index) => ({
        at: index / 2,
        notes: [{ name: "C4", length: 0.5 }],
      })),
    ),
  ),
  47,
);

function cadenceTo(
  goalStart: number,
  goalEnd: number | undefined,
): CadenceHypothesis {
  return {
    ...chordForTest(`cadence:${goalStart}`, [goalStart - 1, goalEnd]),
    kind: "Cadence",
    goalStart,
    goalEnd,
  } as unknown as CadenceHypothesis;
}

const startsFor = (...cadences: readonly CadenceHypothesis[]) =>
  phraseStarts(
    heard,
    new Map(cadences.map((each) => [each.goalStart, [each]] as const)),
  );

describe("phraseStarts", () => {
  it("begins phrases where the goal chord of a cadence far enough from the start ends", () => {
    expect(startsFor(cadenceTo(7, 8), cadenceTo(15, 16))).toEqual([0, 8, 16]);
  });

  it("begins none after a goal chord still sounding", () => {
    expect(startsFor(cadenceTo(7, undefined))).toEqual([0]);
  });

  it("begins none after a goal too near the start for a phrase", () => {
    expect(startsFor(cadenceTo(1, 2))).toEqual([0]);
  });
});
