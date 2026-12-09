import * as PieceSections from "#state/page/pieceSections.ts";

describe("PieceSections.rangeLabel", () => {
  it("names a range by its first and last measures", () => {
    expect(PieceSections.rangeLabel(5, 8)).toBe("m. 5–8");
  });

  it("names a single measure on its own", () => {
    expect(PieceSections.rangeLabel(5, 5)).toBe("m. 5");
  });
});
