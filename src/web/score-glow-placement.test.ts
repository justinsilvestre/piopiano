import { describe, expect, it } from "vitest";
import { placementAt } from "#web/score-glow-placement.ts";

const LINES = [100, 110, 120, 130, 140];

describe("placementAt", () => {
  it("puts a height near a line on that line", () => {
    expect(placementAt(LINES, 111.5)).toMatchObject({ y: 110, isOnLine: true });
  });

  it("puts a height between two lines in their space", () => {
    expect(placementAt(LINES, 114)).toMatchObject({ y: 115, isOnLine: false });
  });

  it("puts a ledger line below the staff on a line", () => {
    expect(placementAt(LINES, 150).isOnLine).toBe(true);
  });

  it("finds no line drawn below a space under the staff", () => {
    expect(placementAt(LINES, 145).isOpenBelow).toBe(true);
  });

  it("finds a line drawn below the bottom space of the staff", () => {
    expect(placementAt(LINES, 135).isOpenBelow).toBe(false);
  });

  it("finds no line drawn above a space over the staff", () => {
    expect(placementAt(LINES, 95).isOpenAbove).toBe(true);
  });

  it("measures a step as half a space", () => {
    expect(placementAt(LINES, 120).step).toBe(5);
  });
});
