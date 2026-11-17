import { describe, expect, it } from "vitest";
import { type MeasureSpan, placeLabels } from "./place-labels";
import { readRomanText } from "./read-roman-text";

const fourFour = (count: number) =>
  new Map<number, MeasureSpan>(
    Array.from({ length: count }, (_, index) => [
      index + 1,
      { start: index, length: 1 },
    ]),
  );

const spansOf = (text: string, measures: ReadonlyMap<number, MeasureSpan>) =>
  placeLabels(readRomanText(text), measures).map((label) => [
    label.onset,
    label.end,
  ]);

describe("placeLabels", () => {
  it("places each label at its measure's start plus its beats", () => {
    expect(spansOf("m1 I b3 V\nm2 I", fourFour(2))).toEqual([
      [0, 0.5],
      [0.5, 1],
      [1, 2],
    ]);
  });

  it("counts beats in the analysis's beat length", () => {
    expect(spansOf("Time signature: 6/8\nm1 I b2 V", fourFour(1))[1]?.[0]).toBe(
      0.375,
    );
  });

  it("counts beats in the time signature in effect at the label's measure", () => {
    expect(
      spansOf(
        "Time signature: 6/8\nm1 I\nTime signature: 2/4\nm2 I b2 V",
        fourFour(2),
      )[2]?.[0],
    ).toBe(1.25);
  });

  it("leaves out labels in measures outside the passage", () => {
    expect(spansOf("m1 I\nm2 V\nm3 I", fourFour(2))).toEqual([
      [0, 1],
      [1, 2],
    ]);
  });
});
