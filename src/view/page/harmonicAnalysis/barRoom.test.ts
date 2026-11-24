import { describe, expect, it } from "vitest";
import { chipLeftBeside } from "#view/page/harmonicAnalysis/barRoom.ts";

describe("chipLeftBeside", () => {
  it("sets a chip just past a label that runs on past its start", () => {
    expect(chipLeftBeside([{ left: 100, right: 180 }], 150)).toBe(183);
  });

  it("leaves a chip where it is when the labels end before it", () => {
    expect(chipLeftBeside([{ left: 100, right: 140 }], 150)).toBe(150);
  });

  it("leaves a chip where it is beside a label that begins after it", () => {
    expect(chipLeftBeside([{ left: 160, right: 240 }], 150)).toBe(150);
  });

  it("sets a chip past the furthest of the labels it would cover", () => {
    expect(
      chipLeftBeside(
        [
          { left: 100, right: 180 },
          { left: 120, right: 210 },
        ],
        150,
      ),
    ).toBe(213);
  });
});
