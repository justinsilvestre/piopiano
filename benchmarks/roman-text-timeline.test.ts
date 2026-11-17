import { describe, expect, it } from "vitest";
import { readRomanText } from "./read-roman-text";
import { measureAt, timelineOf } from "./roman-text-timeline";

const spansOf = (text: string) =>
  timelineOf(readRomanText(text)).labels.map((label) => [
    label.start,
    label.end,
  ]);

describe("timelineOf", () => {
  it("places labels from their measures and beats, counting measure 0 in full", () => {
    expect(spansOf("Time Signature: 3/4\nm0 b3 C: V\nm1 I b3 V")).toEqual([
      [0.5, 0.75],
      [0.75, 1.25],
      [1.25, 1.5],
    ]);
  });

  it("follows a change of time signature from the next measure", () => {
    expect(
      spansOf(
        "Time Signature: 2/4\nm1 C: I\nTime Signature: 3/4\nm2 V b3 I",
      )[2],
    ).toEqual([1.5, 1.75]);
  });

  it("keeps the later of two labels written for the same time", () => {
    expect(
      timelineOf(readRomanText("m1 C: I\nm1 V")).labels.map(
        (label) => label.numeral,
      ),
    ).toEqual(["V"]);
  });
});

describe("measureAt", () => {
  it("finds the measure that holds a time", () => {
    expect(measureAt(timelineOf(readRomanText("m1 C: I\nm2 V")), 1.5)).toBe(1);
  });
});
