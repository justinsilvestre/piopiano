import { unique } from "#core/list.ts";
import * as Level from "#state/scales/level.ts";

describe("Scales.Level", () => {
  it("all lists the Initial level and then Levels 1 to 8", () => {
    expect(Level.all).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it("description gives each level its own line", () => {
    expect(
      unique(Level.all.map(Level.description).filter((line) => line !== ""))
        .length,
    ).toEqual(9);
  });
});
