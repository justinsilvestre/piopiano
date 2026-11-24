import { describe, expect, it } from "vitest";
import { chordForTest } from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import type { CadenceHypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  overlapStarts,
  phraseStarts,
} from "#state/harmonicAnalysis/engine/layers/phrases/phraseStarts.ts";
import { heardUpTo } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import { stepsOf } from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";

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

const overlapsFor = (...cadences: readonly CadenceHypothesis[]) =>
  overlapStarts(
    heard,
    new Map(cadences.map((each) => [each.goalStart, [each]] as const)),
  );

describe("overlapStarts", () => {
  it("lets a phrase begin on a goal chord arriving at a measure's downbeat, entered where that chord ends", () => {
    expect([...overlapsFor(cadenceTo(8, 10))]).toEqual([[8, 10]]);
  });

  it("lets a phrase begin on a goal chord arriving within the beat after a downbeat", () => {
    const eighths = heardUpTo(
      observe(
        stepsOf(
          Array.from({ length: 48 }, (_, index) => ({
            at: index / 8,
            notes: [{ name: "C4", length: 0.125 }],
          })),
        ),
      ),
      47,
    );
    const cadence = cadenceTo(9, 12);
    expect([...overlapStarts(eighths, new Map([[9, [cadence]]]))]).toEqual([
      [9, 12],
    ]);
  });

  it("lets none begin on a goal chord arriving later in its measure", () => {
    expect([...overlapsFor(cadenceTo(9, 10))]).toEqual([]);
  });

  it("lets none begin on a goal chord still sounding", () => {
    expect([...overlapsFor(cadenceTo(8, undefined))]).toEqual([]);
  });
});
