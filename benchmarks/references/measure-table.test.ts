import { describe, expect, it } from "vitest";
import { measureTableOf, timeInTable, whereInTable } from "./measure-table";

const spans = new Map([
  [1, { start: 0, length: 0.75 }],
  [2, { start: 0.75, length: 0.75 }],
]);
const steps = [
  { timestamp: 0, beatLength: 0.25 },
  { timestamp: 0.75, beatLength: 0.375 },
];
const table = measureTableOf(spans, steps);

describe("measureTableOf", () => {
  it("lists each measure with its start, its length and the beat of its first step", () => {
    expect(table[1]).toEqual({
      measure: 2,
      start: 0.75,
      length: 0.75,
      beat: 0.375,
    });
  });
});

describe("whereInTable", () => {
  it("names a time by its measure and beat", () => {
    expect(whereInTable(table, 1.125)).toBe("m2 b2");
  });
});

describe("timeInTable", () => {
  it("gives the time of a measure and beat", () => {
    expect(timeInTable(table, "m2 b2")).toBe(1.125);
  });

  it("gives nothing for a measure the table does not hold", () => {
    expect(timeInTable(table, "m9 b1")).toBeUndefined();
  });
});
