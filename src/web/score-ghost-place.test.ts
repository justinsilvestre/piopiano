import { describe, expect, it } from "vitest";
import { ghostBox, ghostCenters } from "#web/score-ghost-place.ts";

const head = { left: 100, top: 50, width: 12, height: 10 };

describe("ghostBox", () => {
  it("raises a ghost half a staff space for each letter name above its head", () => {
    expect(ghostBox(head, 3, 5, 300).top).toBe(35);
  });

  it("lowers a ghost half a staff space for each letter name below its head", () => {
    expect(ghostBox(head, -2, 5, 300).top).toBe(60);
  });

  it("centers a ghost on the given place", () => {
    expect(ghostBox(head, 0, 5, 300).left).toBe(294);
  });

  it("gives a ghost the size of its head", () => {
    expect(ghostBox(head, 0, 5, 300).width).toBe(12);
  });
});

/** A ghost a number of letter names above `head`, with or without an accidental. */
function ghost(letterSteps: number, hasAccidental: boolean) {
  return { box: ghostBox(head, letterSteps, 5, 106), hasAccidental };
}

describe("ghostCenters", () => {
  it("lines a ghost up with its step's heads when it clears them by a fourth", () => {
    expect(ghostCenters([head], [ghost(3, false)], 5)).toEqual([106]);
  });

  it("puts a ghost a third from a head just after the step's heads", () => {
    expect(ghostCenters([head], [ghost(2, false)], 5)).toEqual([122]);
  });

  it("puts a ghost a second from a head just after the step's heads", () => {
    expect(ghostCenters([head], [ghost(1, false)], 5)).toEqual([122]);
  });

  it("leaves room for the accidental of a ghost put after the step's heads", () => {
    expect(ghostCenters([head], [ghost(0, true)], 5)).toEqual([130]);
  });

  it("moves a ghost a second from another ghost further along", () => {
    expect(ghostCenters([head], [ghost(1, false), ghost(0, false)], 5)).toEqual(
      [122, 134],
    );
  });

  it("moves a ghost with an accidental further along by room for the accidental too", () => {
    expect(ghostCenters([head], [ghost(1, false), ghost(0, true)], 5)).toEqual([
      122, 154,
    ]);
  });
});
