import { describe, expect, it } from "vitest";
import {
  labelRoomOf,
  plainLabelRoomOf,
} from "#view/page/harmonicAnalysis/layout.ts";

describe("labelRoomOf", () => {
  it("keeps a wide bar's label within the bar's padding, whatever is free beyond it", () => {
    expect(labelRoomOf(100, 300)).toBe(90);
  });

  it("leaves room for the mark of what changed before a wide bar's label", () => {
    expect(labelRoomOf(100, 300, true)).toBe(78);
  });

  it("lets a narrow bar's label run on into the free room to its right", () => {
    expect(labelRoomOf(40, 300)).toBeCloseTo(319.6, 0);
  });

  it("keeps a narrow bar's label within its padding where nothing beyond it is free", () => {
    expect(labelRoomOf(40, 40)).toBeCloseTo(34.8, 0);
  });

  it("lets a tight bar's label reach its edges", () => {
    expect(labelRoomOf(20, 20)).toBeCloseTo(21.7, 0);
  });
});

describe("plainLabelRoomOf", () => {
  it("keeps a label within the bar's padding", () => {
    expect(plainLabelRoomOf(40)).toBe(30);
  });
});
