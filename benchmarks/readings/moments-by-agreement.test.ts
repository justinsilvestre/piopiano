import { describe, expect, it } from "vitest";
import { chordForTest } from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import { heardUpTo } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import { comparedSpansOf } from "../analysts/analyst-comparison";
import { expertTimelineOf } from "../references/expert-timeline";
import { type MeasureSpan, placeLabels } from "../references/place-labels";
import { readRomanText } from "../references/read-roman-text";
import {
  momentFiguresOf,
  placesOfLabels,
  placesOfSpans,
  summedMomentFigures,
} from "./moments-by-agreement";

const SPANS = new Map<number, MeasureSpan>([
  [1, { start: 0, length: 1 }],
  [2, { start: 1, length: 1 }],
]);
const ONSETS = [0, 1];

const placed = (text: string) => placeLabels(readRomanText(text), SPANS);

const placesOfTwo = (one: string, other: string) =>
  placesOfSpans(
    comparedSpansOf(
      expertTimelineOf(placed(one), SPANS),
      expertTimelineOf(placed(other), SPANS),
    ),
  );

/** A live C-major chord over both measures. */
const SNAPSHOT = {
  heard: heardUpTo(observe([]), 0),
  hypotheses: new Map([["c", chordForTest("c", [0, undefined])]]),
  rankings: {},
};

const figuresOf = (places: ReturnType<typeof placesOfSpans>) =>
  momentFiguresOf(places, [SNAPSHOT, SNAPSHOT], ONSETS);

describe("momentFiguresOf", () => {
  it("counts the time the experts name the same chord as agreeing", () => {
    expect(
      figuresOf(placesOfTwo("m1 C: I\nm2 C: V", "m1 C: I\nm2 C: IV")).hindsight
        .chordsAgree.time,
    ).toBe(1);
  });

  it("counts the time they name different chords as differing", () => {
    expect(
      figuresOf(placesOfTwo("m1 C: I\nm2 C: V", "m1 C: I\nm2 C: IV")).atTheTime
        .chordsDiffer.chords,
    ).toBe(1);
  });

  it("counts the time they name different keys as differing", () => {
    expect(
      figuresOf(placesOfTwo("m1 C: I", "m1 a: III")).hindsight.keysDiffer.time,
    ).toBe(2);
  });

  it("counts every label of one expert as agreeing", () => {
    expect(
      figuresOf(placesOfLabels(placed("m1 C: I\nm2 C: V"))).hindsight
        .chordsAgree.time,
    ).toBe(2);
  });
});

describe("summedMomentFigures", () => {
  it("adds the figures of several pieces", () => {
    const one = figuresOf(placesOfLabels(placed("m1 C: I")));
    expect(summedMomentFigures([one, one]).hindsight.keysAgree.time).toBe(4);
  });
});
