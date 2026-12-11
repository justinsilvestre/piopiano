import { describe, expect, it } from "vitest";
import {
  autoScrollSpeed,
  hasMovedFarEnough,
  isMeasureBetween,
} from "#web/measure-drag.ts";

describe("hasMovedFarEnough", () => {
  it("is false for a press that stays put", () => {
    expect(hasMovedFarEnough({ x: 10, y: 10 }, { x: 10, y: 10 })).toBe(false);
  });

  it("is false for a press that wobbles a few pixels", () => {
    expect(hasMovedFarEnough({ x: 10, y: 10 }, { x: 13, y: 14 })).toBe(false);
  });

  it("is true for a press that moves sideways beyond the threshold", () => {
    expect(hasMovedFarEnough({ x: 10, y: 10 }, { x: 17, y: 10 })).toBe(true);
  });

  it("is true for a press that moves diagonally beyond the threshold", () => {
    expect(hasMovedFarEnough({ x: 10, y: 10 }, { x: 5, y: 5 })).toBe(true);
  });
});

describe("isMeasureBetween", () => {
  it("includes the pressed measure", () => {
    expect(isMeasureBetween(3, 3, 7)).toBe(true);
  });

  it("includes the measure reached", () => {
    expect(isMeasureBetween(7, 3, 7)).toBe(true);
  });

  it("includes a measure in between when dragging forward", () => {
    expect(isMeasureBetween(5, 3, 7)).toBe(true);
  });

  it("includes a measure in between when dragging backward", () => {
    expect(isMeasureBetween(5, 7, 3)).toBe(true);
  });

  it("excludes a measure beyond the measure reached", () => {
    expect(isMeasureBetween(8, 3, 7)).toBe(false);
  });

  it("excludes a measure before both ends when dragging backward", () => {
    expect(isMeasureBetween(2, 7, 3)).toBe(false);
  });
});

describe("autoScrollSpeed", () => {
  const visible = { top: 100, bottom: 700 };

  describe("when the pointer is well inside the visible area", () => {
    it("is zero", () => {
      expect(autoScrollSpeed(400, visible)).toBe(0);
    });
  });

  describe("when the pointer is near the top", () => {
    it("scrolls up slowly at the edge of the zone", () => {
      expect(autoScrollSpeed(145, visible)).toBe(-5);
    });

    it("scrolls up at full speed at the top", () => {
      expect(autoScrollSpeed(100, visible)).toBe(-20);
    });

    it("scrolls up at full speed above the top", () => {
      expect(autoScrollSpeed(40, visible)).toBe(-20);
    });
  });

  describe("when the pointer is near the bottom", () => {
    it("scrolls down at half speed halfway into the zone", () => {
      expect(autoScrollSpeed(670, visible)).toBe(10);
    });

    it("scrolls down at full speed below the bottom", () => {
      expect(autoScrollSpeed(760, visible)).toBe(20);
    });
  });

  describe("when the visible area is too short for both zones", () => {
    it("is zero in the middle", () => {
      expect(autoScrollSpeed(150, { top: 100, bottom: 200 })).toBe(0);
    });
  });
});
