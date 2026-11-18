import { describe, expect, it } from "vitest";
import { chunksWithin, lineChunksOf } from "#web/score-line-chunks.ts";

const measures = [
  { left: 0, right: 10 },
  { left: 10, right: 25 },
  { left: 25, right: 30 },
  { left: 30, right: 42 },
  { left: 42, right: 50 },
];

describe("lineChunksOf", () => {
  it("groups the measures into stretches of the given size", () => {
    expect(
      lineChunksOf(measures, 2).map(({ left, right }) => [left, right]),
    ).toEqual([
      [0, 25],
      [25, 42],
      [42, 50],
    ]);
  });

  it("lets the first stretch draw everything before its last measure ends", () => {
    expect(lineChunksOf(measures, 2)[0]?.fromX).toBe(Number.NEGATIVE_INFINITY);
  });

  it("lets the last stretch draw everything after the one before it", () => {
    expect(lineChunksOf(measures, 2)[2]?.toX).toBe(Number.POSITIVE_INFINITY);
  });

  it("starts each stretch's drawing where the one before it stops", () => {
    const [first, second] = lineChunksOf(measures, 2);
    expect(second?.fromX).toBe(first?.toX);
  });

  it("is one stretch drawing everything when there are no measures", () => {
    expect(lineChunksOf([], 2)).toEqual([
      {
        left: 0,
        right: 0,
        fromX: Number.NEGATIVE_INFINITY,
        toX: Number.POSITIVE_INFINITY,
      },
    ]);
  });
});

describe("chunksWithin", () => {
  const chunks = lineChunksOf(measures, 2);

  it("lists the stretches that reach into the extent", () => {
    expect(chunksWithin(chunks, { left: 20, right: 28 })).toEqual([0, 1]);
  });

  it("lists none when the extent lies beyond the line", () => {
    expect(chunksWithin(chunks, { left: 60, right: 80 })).toEqual([]);
  });
});
