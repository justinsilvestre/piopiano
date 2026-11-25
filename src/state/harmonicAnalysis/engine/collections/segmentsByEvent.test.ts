import { describe, expect, it } from "vitest";
import { segmentsByEvent } from "#state/harmonicAnalysis/engine/collections/segmentsByEvent.ts";

const path = [
  { id: "a", from: 2, to: 4 },
  { id: "b", from: 4, to: 7 },
];

describe("segmentsByEvent", () => {
  it("finds the segment holding an event", () => {
    expect(segmentsByEvent(path)(5)).toEqual([path[1]]);
  });

  it("finds no segment where an event lies at the end of the last one", () => {
    expect(segmentsByEvent(path)(7)).toEqual([]);
  });

  it("finds no segment before the path begins", () => {
    expect(segmentsByEvent(path)(1)).toEqual([]);
  });

  it("finds every segment holding an event, in the path's order, where segments overlap", () => {
    const overlapping = [...path, { id: "c", from: 3, to: 5 }];
    expect(segmentsByEvent(overlapping)(3).map((each) => each.id)).toEqual([
      "a",
      "c",
    ]);
  });

  it("finds no segment in an empty path", () => {
    expect(segmentsByEvent([])(0)).toEqual([]);
  });
});
