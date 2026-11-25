import { describe, expect, it } from "vitest";
import { rowsOf, stackedRowsOf } from "#state/page/harmonicAnalysis/rows.ts";

const onsets = [0, 1, 2, 3];

describe("rowsOf", () => {
  it("puts spans that do not overlap in the top row", () => {
    expect(
      rowsOf(onsets, [
        { start: 0, end: 1 },
        { start: 1, end: 3 },
      ]),
    ).toEqual([0, 0]);
  });

  it("moves an overlapping span down a row", () => {
    expect(
      rowsOf(onsets, [
        { start: 0, end: 2 },
        { start: 1, end: 3 },
      ]),
    ).toEqual([0, 1]);
  });

  it("gives a span the highest row free across its whole length", () => {
    expect(
      rowsOf(onsets, [
        { start: 0, end: 1 },
        { start: 2, end: 3 },
        { start: 0, end: 3 },
        { start: 1, end: 2 },
      ]),
    ).toEqual([0, 0, 1, 0]);
  });

  it("puts a span given as beneath another in a row below that one, though a row above is free", () => {
    expect(
      rowsOf(
        onsets,
        [
          { start: 1, end: 2 },
          { start: 0, end: 1 },
        ],
        [undefined, 0],
      ),
    ).toEqual([0, 1]);
  });

  it("puts a span given a lowest row in that row, though a row above is free", () => {
    expect(rowsOf(onsets, [{ start: 0, end: 1 }], [], [2])).toEqual([2]);
  });

  it("puts a span given a lowest row below it where that row is taken", () => {
    expect(
      rowsOf(
        onsets,
        [
          { start: 0, end: 1 },
          { start: 0, end: 1 },
        ],
        [],
        [1, 1],
      ),
    ).toEqual([1, 2]);
  });

  it("finds rows past the first thirty-two", () => {
    const spans = Array.from({ length: 40 }, () => ({ start: 0, end: 4 }));
    expect(rowsOf([...onsets, 4], spans).at(-1)).toBe(39);
  });
});

describe("stackedRowsOf", () => {
  it("puts spans that do not overlap in the top row", () => {
    expect(
      stackedRowsOf([
        { start: 0, end: 1 },
        { start: 1, end: 3 },
      ]),
    ).toEqual([0, 0]);
  });

  it("keeps a later span beneath an earlier one it overlaps, though a row above is free over its length", () => {
    expect(
      stackedRowsOf([
        { start: 0, end: 1 },
        { start: 0, end: 3 },
        { start: 2, end: 3 },
      ]),
    ).toEqual([0, 1, 2]);
  });
});
