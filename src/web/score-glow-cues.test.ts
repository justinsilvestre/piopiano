import { describe, expect, it } from "vitest";
import { cueShapes } from "#web/score-glow-cues.ts";
import type { Head } from "#web/score-glow-shape.ts";

const LINES = [100, 110, 120, 130, 140];
const SHARP = { kind: "Sharp", color: "#ffee00" } as const;
const FLAT = { kind: "Flat", color: "#203080" } as const;

function headAt(y: number): Head {
  return { outline: "M0 0Z", box: { x: 50, y: y - 5, width: 12, height: 10 } };
}

describe("cueShapes", () => {
  describe("for a sharp on a line", () => {
    it("draws a bloom and a rim over the top of the head", () => {
      expect(
        cueShapes(SHARP, headAt(120), LINES).map((shape) => shape.layer),
      ).toEqual(["CueBloom", "CueBlur"]);
    });

    it("fades the rim from 8.2 above the line to 0.4 above it", () => {
      expect(cueShapes(SHARP, headAt(120), LINES)[1]?.paint).toMatchObject({
        top: 111.8,
        bottom: 119.6,
      });
    });

    it("starts the bloom low enough that its blur stops at the line above", () => {
      expect(cueShapes(SHARP, headAt(120), LINES)[0]?.paint).toMatchObject({
        top: 112.4,
      });
    });
  });

  describe("for a sharp in a space", () => {
    it("draws a band across the top of the space, fading downward", () => {
      expect(cueShapes(SHARP, headAt(115), LINES)[0]).toMatchObject({
        layer: "Cues",
        geometry: { y: 110.4, height: 5.5 },
        fade: "Down",
      });
    });
  });

  describe("for a sharp in a space above the staff", () => {
    it("draws a cap from 8 above the note's center to 0.4 below it", () => {
      expect(cueShapes(SHARP, headAt(95), LINES)[0]?.paint).toMatchObject({
        top: 87,
        bottom: 95.4,
      });
    });
  });

  describe("for a flat on a line", () => {
    it("draws a patch in the space below, fading downward", () => {
      expect(cueShapes(FLAT, headAt(120), LINES)[0]).toMatchObject({
        geometry: { y: 120.5, height: 9 },
        fade: "Down",
        opacity: 0.9,
      });
    });
  });

  describe("for a flat in a space", () => {
    it("draws a soft streak above the line below, cut off short of it by its blur", () => {
      expect(cueShapes(FLAT, headAt(115), LINES)[0]).toMatchObject({
        layer: "CueSoft",
        geometry: { cy: 118.7 },
        clip: { bottom: 118.8 },
      });
    });
  });

  describe("for a flat in a space below the staff", () => {
    it("shades the bottom of the band and a little past it, fading in downward", () => {
      expect(cueShapes(FLAT, headAt(145), LINES)[0]).toMatchObject({
        layer: "CueBlur",
        geometry: { y: 144, height: 8.5 },
        fade: "Up",
      });
    });
  });
});
