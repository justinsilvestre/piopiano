import { describe, expect, it } from "vitest";
import { expertTimelineOf } from "./expert-timeline";
import { type MeasureSpan, placeLabels } from "./place-labels";
import { readRomanText } from "./read-roman-text";

const spans = new Map<number, MeasureSpan>([
  [1, { start: 0, length: 1 }],
  [2, { start: 1, length: 1 }],
]);

const timelineOf = (text: string) =>
  expertTimelineOf(placeLabels(readRomanText(text), spans), spans);

describe("expertTimelineOf", () => {
  it("lays each label from its onset to its end", () => {
    expect(
      timelineOf("m1 I b3 V\nm2 I").labels.map((label) => [
        label.start,
        label.end,
      ]),
    ).toEqual([
      [0, 0.5],
      [0.5, 1],
      [1, 2],
    ]);
  });

  it("lists where each measure begins by its number, with the end of the last", () => {
    expect(timelineOf("m1 I").measureStarts).toEqual([0, 0, 1, 2]);
  });
});
