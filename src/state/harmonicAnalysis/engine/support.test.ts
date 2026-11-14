import { describe, expect, it } from "vitest";
import {
  chord,
  contextFor,
  key,
  span,
} from "#state/harmonicAnalysis/engine/contextForTest.ts";
import type { Scored, State } from "#state/harmonicAnalysis/engine/engine.ts";
import type { Segment } from "#state/harmonicAnalysis/engine/interpretation.ts";
import {
  sharesOf,
  snapshotOf,
  TEMPERATURE,
} from "#state/harmonicAnalysis/engine/support.ts";
import { melody } from "#state/harmonicAnalysis/observations/passageForTest.ts";

const passage = melody("C5", "E5", "G5");

function scored(segments: readonly Segment[], score: number): Scored {
  const context = contextFor(passage, segments);
  return { interpretation: context.interpretation, score, context };
}

function stateOf(...kept: readonly Scored[]): State {
  return { heard: kept[0]?.context?.heard as State["heard"], kept };
}

const inC = [span(0, chord("C"))];
const inG = [span(0, chord("C"), key("G"))];
const inCWithTwoSpans = [span(0, chord("C")), span(2, chord("E", "Minor"))];

describe("sharesOf", () => {
  it("gives equal scores equal shares", () => {
    expect(sharesOf([3, 3])).toEqual([0.5, 0.5]);
  });

  it("weighs a score higher by the temperature e times as much", () => {
    const [higher = 0, lower = 0] = sharesOf([TEMPERATURE, 0]);
    expect(higher / lower).toBeCloseTo(Math.E);
  });

  it("gives shares that add up to one", () => {
    expect(
      sharesOf([4, 1, -2]).reduce((sum, share) => sum + share, 0),
    ).toBeCloseTo(1);
  });
});

describe("snapshotOf", () => {
  it("gives a reading held by every kept interpretation full support", () => {
    expect(
      snapshotOf(
        stateOf(scored(inC, 2), scored(inCWithTwoSpans, 1)),
      ).supports.get("key:0:C"),
    ).toBe(1);
  });

  it("weighs a reading against its rival at the best score of each", () => {
    expect(
      snapshotOf(stateOf(scored(inC, 2), scored(inG, 0))).supports.get(
        "key:0:C",
      ),
    ).toBeCloseTo(sharesOf([2, 0])[0] ?? 0);
  });

  it("counts a reading once however many of its variants are kept", () => {
    const variants = stateOf(
      scored(inC, 2),
      scored(inCWithTwoSpans, 1.9),
      scored(inG, 0),
    );
    expect(snapshotOf(variants).supports.get("key:0:G")).toBeCloseTo(
      sharesOf([2, 0])[1] ?? 0,
    );
  });
});
