import { describe, expect, it } from "vitest";
import { scrollDistance, sidewaysScroll } from "#web/score-scroll.ts";

const visible = { top: 100, bottom: 700 };

describe("scrollDistance", () => {
  it("is zero when every shown line is in view", () => {
    const lines = [
      { top: 200, bottom: 350 },
      { top: 360, bottom: 510 },
    ];
    expect(scrollDistance(lines, visible)).toBe(0);
  });

  it("brings the first line to the top when a later one is cut off", () => {
    const lines = [
      { top: 500, bottom: 650 },
      { top: 660, bottom: 810 },
    ];
    expect(scrollDistance(lines, visible)).toBe(392);
  });

  it("brings a line below the visible area up to its top", () => {
    expect(scrollDistance([{ top: 1200, bottom: 1350 }], visible)).toBe(1092);
  });

  it("brings a line above the visible area down to its top", () => {
    expect(scrollDistance([{ top: -300, bottom: -150 }], visible)).toBe(-408);
  });

  it("is zero when there is no line", () => {
    expect(scrollDistance([], visible)).toBe(0);
  });
});

describe("sidewaysScroll", () => {
  const view = {
    left: 0,
    width: 600,
    inset: 100,
    scrollLeft: 0,
    scrollWidth: 6000,
  };

  it("leaves the line where it is while the cursor is well inside the view", () => {
    expect(sidewaysScroll({ left: 400, right: 402 }, view).distance).toBe(0);
  });

  it("brings a cursor beyond the right edge to where the music just heard stays in view before it", () => {
    expect(sidewaysScroll({ left: 2000, right: 2002 }, view).distance).toBe(
      1675,
    );
  });

  it("brings a cursor too near the covered left edge back to the same place", () => {
    expect(sidewaysScroll({ left: 150, right: 152 }, view).distance).toBe(-175);
  });

  it("glides to a cursor just past the edge", () => {
    expect(sidewaysScroll({ left: 590, right: 592 }, view).isJump).toBe(false);
  });

  it("jumps to a cursor more than a view away", () => {
    expect(sidewaysScroll({ left: 2000, right: 2002 }, view).isJump).toBe(true);
  });

  it("finds a cursor it can bring into view within reach", () => {
    expect(sidewaysScroll({ left: 2000, right: 2002 }, view).isReachable).toBe(
      true,
    );
  });

  it("finds a cursor beyond the line's width so far out of reach", () => {
    expect(
      sidewaysScroll({ left: 2000, right: 2002 }, { ...view, scrollWidth: 600 })
        .isReachable,
    ).toBe(false);
  });
});
