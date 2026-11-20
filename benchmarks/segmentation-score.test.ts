import { describe, expect, it } from "vitest";
import {
  directionalHammingDistance,
  segmentationScoreOf,
  segmentsOf,
  summedSegmentationScores,
} from "./segmentation-score.ts";

describe("segmentsOf", () => {
  it("joins neighbouring stretches of the same chord", () => {
    expect(
      segmentsOf(
        [
          { start: 0, end: 1, chord: "C" },
          { start: 1, end: 2, chord: "C" },
          { start: 2, end: 3, chord: "G" },
        ],
        { start: 0, end: 3 },
      ),
    ).toEqual([
      { start: 0, end: 2, chord: "C" },
      { start: 2, end: 3, chord: "G" },
    ]);
  });

  it("cuts the stretches to the span", () => {
    expect(
      segmentsOf(
        [
          { start: 0, end: 2, chord: "C" },
          { start: 2, end: 4, chord: "G" },
        ],
        { start: 1, end: 3 },
      ),
    ).toEqual([
      { start: 1, end: 2, chord: "C" },
      { start: 2, end: 3, chord: "G" },
    ]);
  });

  it("leaves out stretches outside the span", () => {
    expect(
      segmentsOf(
        [
          { start: 0, end: 1, chord: "C" },
          { start: 1, end: 2, chord: "G" },
        ],
        { start: 1, end: 2 },
      ),
    ).toEqual([{ start: 1, end: 2, chord: "G" }]);
  });
});

describe("directionalHammingDistance", () => {
  const whole = [{ start: 0, end: 4, chord: "C" }];
  const halves = [
    { start: 0, end: 2, chord: "C" },
    { start: 2, end: 4, chord: "G" },
  ];

  it("is zero for the same segmentation", () => {
    expect(directionalHammingDistance(halves, halves)).toBe(0);
  });

  it("counts the time of a reference segment outside the estimated segment that covers most of it", () => {
    expect(directionalHammingDistance(whole, halves)).toBe(2);
  });

  it("is zero where every reference segment lies within one estimated segment", () => {
    expect(directionalHammingDistance(halves, whole)).toBe(0);
  });

  it("ignores the chords' names", () => {
    expect(
      directionalHammingDistance(halves, [
        { start: 0, end: 2, chord: "F" },
        { start: 2, end: 4, chord: "D" },
      ]),
    ).toBe(0);
  });
});

describe("segmentationScoreOf", () => {
  it("gives the time and both directional distances of an estimate that divides more finely", () => {
    expect(
      segmentationScoreOf(
        [{ start: 0, end: 4, chord: "C" }],
        [
          { start: 0, end: 1, chord: "C" },
          { start: 1, end: 4, chord: "G" },
        ],
      ),
    ).toEqual({ time: 4, overSegmentation: 1, underSegmentation: 0 });
  });
});

describe("summedSegmentationScores", () => {
  it("adds the times and the distances", () => {
    expect(
      summedSegmentationScores([
        { time: 4, overSegmentation: 1, underSegmentation: 0 },
        { time: 2, overSegmentation: 0, underSegmentation: 0.5 },
      ]),
    ).toEqual({ time: 6, overSegmentation: 1, underSegmentation: 0.5 });
  });
});
