import { describe, expect, it } from "vitest";
import { headOutlineShapes } from "#web/score-glow-outline.ts";
import type { Head } from "#web/score-glow-shape.ts";

const COLOR = "#3db026";

function head(outline: string): Head {
  return { outline, box: { x: 50, y: 115, width: 12, height: 10 } };
}

describe("headOutlineShapes", () => {
  it("draws one line around a filled head", () => {
    expect(headOutlineShapes(COLOR, head("M0 0L9 9Z"))).toHaveLength(1);
  });

  it("draws the line in the outline's color, over the head", () => {
    expect(headOutlineShapes(COLOR, head("M0 0L9 9Z"))[0]).toMatchObject({
      layer: "HeadOutlines",
      paint: { kind: "Solid", color: COLOR },
      isHollow: true,
    });
  });

  it("draws a thinner line inside a hollow head", () => {
    expect(
      headOutlineShapes(COLOR, head("M0 0L9 9ZM2 2L3 3Z"))[1],
    ).toMatchObject({ geometry: { d: "M2 2L3 3Z" }, stroke: 0.6 });
  });
});
