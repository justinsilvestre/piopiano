import { describe, expect, it } from "vitest";
import { parseMistakeMeasures } from "#web/score-mistake-measures.ts";

describe("parseMistakeMeasures", () => {
  it("reads each measure's number of mistakes", () => {
    expect([...parseMistakeMeasures("5:2,12:1")]).toEqual([
      [5, 2],
      [12, 1],
    ]);
  });

  it("reads nothing from an empty attribute", () => {
    expect(parseMistakeMeasures("").size).toBe(0);
  });
});
