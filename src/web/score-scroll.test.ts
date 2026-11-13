import { describe, expect, it } from "vitest";
import { scrollDistance } from "#web/score-scroll.ts";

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
