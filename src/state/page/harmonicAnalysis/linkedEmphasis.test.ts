import { describe, expect, it } from "vitest";
import { linkedIdsOf } from "#state/page/harmonicAnalysis/linkedEmphasis.ts";

const bars = [
  { id: "chord" },
  { id: "tail", joinedTo: ["chord"] },
  { id: "other" },
];

describe("linkedIdsOf", () => {
  it("outlines the bar a shape is joined to while the shape is pointed at", () => {
    expect([...linkedIdsOf(bars, "tail")]).toEqual(["chord"]);
  });

  it("outlines the shapes joined to a bar while the bar is pointed at", () => {
    expect([...linkedIdsOf(bars, "chord")]).toEqual(["tail"]);
  });

  it("outlines nothing while a bar with nothing joined to it is pointed at", () => {
    expect([...linkedIdsOf(bars, "other")]).toEqual([]);
  });

  it("outlines nothing while nothing is pointed at", () => {
    expect([...linkedIdsOf(bars, undefined)]).toEqual([]);
  });
});
