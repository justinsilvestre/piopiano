import { describe, expect, it } from "vitest";
import { beginningAtAny } from "#state/harmonicAnalysis/engine/collections/startIndex.ts";

const items = [
  { id: "a", start: 4 },
  { id: "b", start: 1 },
  { id: "c", start: 4 },
  { id: "d", start: 2 },
];

describe("beginningAtAny", () => {
  it("gives the items beginning at any of the events, in the list's order", () => {
    expect(beginningAtAny(items, [4, 1]).map((each) => each.id)).toEqual([
      "a",
      "b",
      "c",
    ]);
  });

  it("gives each item once when an event is named twice", () => {
    expect(beginningAtAny(items, [2, 2]).map((each) => each.id)).toEqual(["d"]);
  });

  it("gives nothing where no item begins", () => {
    expect(beginningAtAny(items, [7])).toEqual([]);
  });
});
