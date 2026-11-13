import { describe, expect, it } from "vitest";
import { diatonicSteps, transposePitch } from "#web/excerpt-transpose.ts";

describe("diatonicSteps", () => {
  it("moves up one letter from C major to D major", () => {
    expect(diatonicSteps(2, 0, 2)).toBe(1);
  });

  it("moves down one letter from C major to B-flat major", () => {
    expect(diatonicSteps(-2, 0, -2)).toBe(-1);
  });

  it("moves up three letters from C major to F-sharp major", () => {
    expect(diatonicSteps(6, 0, 6)).toBe(3);
  });

  it("moves down three letters from C major to G-flat major", () => {
    expect(diatonicSteps(-6, 0, -6)).toBe(-3);
  });

  it("moves down two letters from E-flat major to C major", () => {
    expect(diatonicSteps(-3, -3, 0)).toBe(-2);
  });
});

describe("transposePitch", () => {
  describe("up two semitones from C major to D major", () => {
    it("maps E to F-sharp", () => {
      expect(transposePitch({ step: "E", alter: 0, octave: 4 }, 2, 1)).toEqual({
        step: "F",
        alter: 1,
        octave: 4,
      });
    });

    it("maps B to C-sharp in the octave above", () => {
      expect(transposePitch({ step: "B", alter: 0, octave: 4 }, 2, 1)).toEqual({
        step: "C",
        alter: 1,
        octave: 5,
      });
    });

    it("maps B-flat to C natural", () => {
      expect(transposePitch({ step: "B", alter: -1, octave: 4 }, 2, 1)).toEqual(
        {
          step: "C",
          alter: 0,
          octave: 5,
        },
      );
    });
  });

  describe("down three semitones from E-flat major to C major", () => {
    it("maps C to A in the octave below", () => {
      expect(
        transposePitch({ step: "C", alter: 0, octave: 4 }, -3, -2),
      ).toEqual({
        step: "A",
        alter: 0,
        octave: 3,
      });
    });

    it("maps F-sharp to D-sharp", () => {
      expect(
        transposePitch({ step: "F", alter: 1, octave: 4 }, -3, -2),
      ).toEqual({
        step: "D",
        alter: 1,
        octave: 4,
      });
    });
  });
});
