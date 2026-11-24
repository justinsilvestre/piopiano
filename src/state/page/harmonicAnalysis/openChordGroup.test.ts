import { describe, expect, it } from "vitest";
import {
  isOpen,
  toggledGroup,
} from "#state/page/harmonicAnalysis/openChordGroup.ts";

describe("isOpen", () => {
  it("holds for a group that still holds a reading it held when opened", () => {
    const open = { readingIds: ["Gmaj7", "Em7"], showsAll: false };
    expect(isOpen(open, ["G", "Em7"])).toBe(true);
  });

  it("does not hold for a group of other readings", () => {
    const open = { readingIds: ["Gmaj7", "Em7"], showsAll: false };
    expect(isOpen(open, ["Dm", "Dø7"])).toBe(false);
  });
});

describe("toggledGroup", () => {
  it("opens a closed group", () => {
    expect(toggledGroup(undefined, ["Gmaj7", "Em7"])).toEqual({
      readingIds: ["Gmaj7", "Em7"],
      showsAll: false,
    });
  });

  it("closes the open group", () => {
    const open = { readingIds: ["Gmaj7", "Em7"], showsAll: true };
    expect(toggledGroup(open, ["Gmaj7", "Em7"])).toBeUndefined();
  });
});
