import { describe, expect, it } from "vitest";
import { readRomanText } from "../references/read-roman-text";
import { timelineOf } from "../references/roman-text-timeline";
import { comparedSpansOf } from "./analyst-comparison";
import {
  pairTotalsOf,
  stabilityByMeasure,
  summedPairTotals,
} from "./analyst-totals";

const spans = comparedSpansOf(
  timelineOf(readRomanText("m1 C: I b3 V\nm2 I")),
  timelineOf(readRomanText("m1 C: I b3 Cad64\nm2 vi")),
);

describe("pairTotalsOf", () => {
  it("counts the time on which the chords agree", () => {
    expect(pairTotalsOf(spans).chord).toBe(0.5);
  });

  it("counts the cadential six-four as agreeing where asked", () => {
    expect(pairTotalsOf(spans).chordWithSixFour).toBe(1);
  });

  it("counts the time of each kind of disagreement", () => {
    expect(pairTotalsOf(spans).disagreements.Other).toBe(1);
  });
});

describe("summedPairTotals", () => {
  it("adds the totals of several pairs", () => {
    expect(
      summedPairTotals([pairTotalsOf(spans), pairTotalsOf(spans)]).time,
    ).toBe(4);
  });
});

describe("stabilityByMeasure", () => {
  it("gives each measure's time with the chord agreed on", () => {
    expect(stabilityByMeasure(spans).map((each) => each.chord)).toEqual([
      0.5, 0,
    ]);
  });
});
