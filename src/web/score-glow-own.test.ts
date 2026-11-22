import { describe, expect, it } from "vitest";
import type { NoteLook } from "#state/score/noteColoring.ts";
import { ownGlowShapes, paleLineShapes } from "#web/score-glow-own.ts";
import type { Head } from "#web/score-glow-shape.ts";

const LINES = [100, 110, 120, 130, 140];
const LOOK: NoteLook = {
  glow: "#1ba300",
  glowAt: "Head",
  paleLine: "#d1edcc",
  headOutline: "#3db026",
  cue: undefined,
  accidentalFill: undefined,
};

/** A head 12 wide and 10 tall, centered at a height. */
function headAt(y: number, outline = "M0 0Z"): Head {
  return { outline, box: { x: 50, y: y - 5, width: 12, height: 10 } };
}

describe("ownGlowShapes", () => {
  describe("for a note on a line", () => {
    it("draws a rim and a streak along the line", () => {
      expect(
        ownGlowShapes(LOOK, headAt(120), LINES).map((shape) => shape.tag),
      ).toEqual(["path", "ellipse"]);
    });

    it("reaches the streak 7.2 beyond the head on each side", () => {
      expect(ownGlowShapes(LOOK, headAt(120), LINES)[1]?.geometry.rx).toBe(
        13.2,
      );
    });
  });

  describe("for a note in a space", () => {
    it("fills the space with a band fading sideways", () => {
      expect(ownGlowShapes(LOOK, headAt(115), LINES)[0]).toMatchObject({
        tag: "rect",
        paint: { kind: "Sideways" },
        geometry: { y: 110.5, height: 9, width: 28 },
      });
    });

    it("keeps the rim within the lines, pulled in by the blur", () => {
      expect(ownGlowShapes(LOOK, headAt(115), LINES)[1]?.clip).toEqual({
        top: 110.9,
        bottom: 119.1,
      });
    });
  });

  describe("for a note in a space below the staff", () => {
    it("fades the band out downward", () => {
      expect(ownGlowShapes(LOOK, headAt(145), LINES)[0]?.fade).toBe("Down");
    });

    it("lets the rim reach past the side with no line", () => {
      expect(ownGlowShapes(LOOK, headAt(145), LINES)[1]?.clip?.bottom).toBe(
        156,
      );
    });
  });

  describe("for a note in a space above the staff", () => {
    it("fades the band out upward", () => {
      expect(ownGlowShapes(LOOK, headAt(95), LINES)[0]?.fade).toBe("Up");
    });
  });

  describe("for a glow where the note above would be written", () => {
    const look: NoteLook = { ...LOOK, glowAt: "NoteAbove" };

    it("draws the shapes of the line it moves to", () => {
      expect(
        ownGlowShapes(look, headAt(115), LINES).map((shape) => shape.tag),
      ).toEqual(["path", "ellipse"]);
    });

    it("moves the rim up a step", () => {
      expect(
        ownGlowShapes(look, headAt(115), LINES)[0]?.geometry.transform,
      ).toBe("translate(0 -5)");
    });

    it("draws it fainter", () => {
      expect(
        ownGlowShapes(look, headAt(115), LINES).map((shape) => shape.opacity),
      ).toEqual([0.6, 0.6]);
    });
  });

  describe("for a glow where the note below would be written", () => {
    it("draws the shapes of the space it moves to", () => {
      expect(
        ownGlowShapes({ ...LOOK, glowAt: "NoteBelow" }, headAt(120), LINES)[0]
          ?.geometry.y,
      ).toBe(120.5);
    });
  });
});

describe("paleLineShapes", () => {
  it("draws one line around a filled head", () => {
    expect(paleLineShapes(LOOK, headAt(120))).toHaveLength(1);
  });

  it("draws a thinner line inside a hollow head", () => {
    expect(
      paleLineShapes(LOOK, headAt(120, "M0 0L9 9ZM2 2L3 3Z"))[1],
    ).toMatchObject({ geometry: { d: "M2 2L3 3Z" }, stroke: 1.7 });
  });
});
