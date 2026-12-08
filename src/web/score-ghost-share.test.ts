import { describe, expect, it } from "vitest";
import { beamBoxes, stepShare } from "#web/score-ghost-share.ts";

const head = { left: 100, top: 50, width: 12, height: 10 };
const measure = { left: 40, right: 300 };

/** A head or accidental at the given place, 50 pixels from the top. */
function at(left: number, width = 12) {
  return { left, top: 50, width, height: 10 };
}

describe("stepShare", () => {
  it("reaches halfway to the notes of the step before", () => {
    expect(
      stepShare([head], { before: [at(70)], after: [] }, measure).left,
    ).toBe(91);
  });

  it("reaches halfway to the notes of the step after", () => {
    expect(
      stepShare([head], { before: [], after: [at(140)] }, measure).right,
    ).toBe(126);
  });

  it("reaches halfway to the accidental of the step after", () => {
    expect(
      stepShare([head], { before: [], after: [at(132, 8), at(140)] }, measure)
        .right,
    ).toBe(122);
  });

  it("starts halfway from the step's own accidental to the step before", () => {
    expect(
      stepShare([head, at(88, 8)], { before: [at(60)], after: [] }, measure)
        .left,
    ).toBe(80);
  });

  it("reaches to the start of the measure where no step is before it", () => {
    expect(stepShare([head], { before: [], after: [] }, measure).left).toBe(40);
  });

  it("stops at the measure's barline before a step in the next measure", () => {
    expect(
      stepShare([head], { before: [], after: [at(400)] }, measure).right,
    ).toBe(300);
  });

  it("takes in the step's own notes where a note of the step before reaches over them", () => {
    expect(
      stepShare([head], { before: [at(96)], after: [] }, measure).left,
    ).toBe(100);
  });
});

describe("beamBoxes", () => {
  const rising = [
    { x: 0, y: 20 },
    { x: 40, y: 0 },
    { x: 40, y: 5 },
    { x: 0, y: 25 },
  ];

  it("cuts a beam into slices of the given width", () => {
    expect(beamBoxes(rising, 10)).toHaveLength(4);
  });

  it("gives each slice only the height the beam takes up within it", () => {
    expect(beamBoxes(rising, 10)[0]).toEqual({
      left: 0,
      top: 15,
      width: 10,
      height: 10,
    });
  });

  it("follows the beam up across the slices", () => {
    expect(beamBoxes(rising, 10)[3]?.top).toBe(0);
  });
});
