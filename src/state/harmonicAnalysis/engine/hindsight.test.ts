import { describe, expect, it } from "vitest";
import {
  hindsightStart,
  isBeyondHindsight,
  likelihoodsWithSettledKept,
  MEASURES_OF_HINDSIGHT,
  settledFinder,
} from "#state/harmonicAnalysis/engine/hindsight.ts";
import {
  chordForTest,
  keyForTest,
} from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { heardUpTo } from "#state/harmonicAnalysis/observations/heard.ts";
import { observe } from "#state/harmonicAnalysis/observations/observations.ts";
import { stepsOf } from "#state/harmonicAnalysis/observations/passageForTest.ts";

/** Two half notes in each measure of 4/4, for the given number of measures: event 2m is the downbeat of measure m + 1. */
function halvesFor(measures: number) {
  return observe(
    stepsOf(
      Array.from({ length: 2 * measures }, (_, index) => ({
        at: index / 2,
        notes: [{ name: "C4", length: 0.5 }],
      })),
    ),
  );
}

const observations = halvesFor(40);
const downbeatOf = (measure: number) => 2 * (measure - 1);

describe("hindsightStart", () => {
  it("is the first event while less music than the horizon has been heard", () => {
    expect(hindsightStart(heardUpTo(observations, downbeatOf(10)))).toBe(0);
  });

  it("is the event the horizon's length before the latest", () => {
    const latest = downbeatOf(30);
    expect(hindsightStart(heardUpTo(observations, latest))).toBe(
      downbeatOf(30 - MEASURES_OF_HINDSIGHT),
    );
  });

  it("counts the part of the latest measure already heard", () => {
    const latest = downbeatOf(30) + 1;
    expect(hindsightStart(heardUpTo(observations, latest))).toBe(
      downbeatOf(30 - MEASURES_OF_HINDSIGHT) + 1,
    );
  });
});

describe("isBeyondHindsight", () => {
  it("holds for a hypothesis whose span ended before the start", () => {
    const chord = chordForTest("chord", [2, 5]);
    expect(isBeyondHindsight(chord, 5)).toBe(true);
  });

  it("does not hold for a hypothesis whose span reaches the start", () => {
    const chord = chordForTest("chord", [2, 6]);
    expect(isBeyondHindsight(chord, 5)).toBe(false);
  });

  it("does not hold for an open hypothesis, however early it began", () => {
    const chord = chordForTest("chord", [0, undefined]);
    expect(isBeyondHindsight(chord, 5)).toBe(false);
  });
});

describe("likelihoodsWithSettledKept", () => {
  const hypotheses = new Map([
    ["early", chordForTest("early", [0, 3])],
    ["late", chordForTest("late", [3, 9])],
  ]);
  const before = new Map([
    ["early", 0.5],
    ["late", 0.5],
  ]);
  const after = new Map([
    ["early", 0.25],
    ["late", 0.25],
  ]);

  it("keeps the likelihood a settled hypothesis had", () => {
    expect(
      likelihoodsWithSettledKept(after, before, hypotheses, (id) =>
        isBeyondHindsight(hypotheses.get(id) ?? chordForTest(id, [0, 9]), 5),
      ).get("early"),
    ).toBe(0.5);
  });

  it("gives a hypothesis within hindsight its new likelihood", () => {
    expect(
      likelihoodsWithSettledKept(after, before, hypotheses, (id) =>
        isBeyondHindsight(hypotheses.get(id) ?? chordForTest(id, [0, 9]), 5),
      ).get("late"),
    ).toBe(0.25);
  });
});

describe("settledFinder", () => {
  const isSettledAmong = (key: ReturnType<typeof keyForTest>) =>
    settledFinder(
      new Map<string, Hypothesis>([
        ["key", key],
        ["chord", chordForTest("chord", [0, 3], ["key"])],
      ]),
      5,
    );

  it("settles a hypothesis that ended before the start, resting on one that did too", () => {
    expect(isSettledAmong(keyForTest("key", [0, 4]))("chord")).toBe(true);
  });

  it("does not settle a hypothesis resting on one still open", () => {
    expect(isSettledAmong(keyForTest("key", [0, undefined]))("chord")).toBe(
      false,
    );
  });

  it("does not settle a hypothesis it does not know", () => {
    expect(isSettledAmong(keyForTest("key", [0, 4]))("other")).toBe(false);
  });
});
