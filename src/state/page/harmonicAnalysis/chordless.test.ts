import { describe, expect, it } from "vitest";
import { chordlessSpans } from "#state/page/harmonicAnalysis/chordless.ts";

describe("chordlessSpans", () => {
  it("finds the music heard between two chords", () => {
    expect(
      chordlessSpans(
        [
          { start: 0, end: 1 },
          { start: 1.5, end: 2 },
        ],
        { start: 0, end: 2 },
      ),
    ).toEqual([{ start: 1, end: 1.5 }]);
  });

  it("finds the music heard after the last chord", () => {
    expect(
      chordlessSpans([{ start: 0, end: 1 }], { start: 0, end: 1.25 }),
    ).toEqual([{ start: 1, end: 1.25 }]);
  });

  it("counts music under any chord, however its rivals cover it", () => {
    expect(
      chordlessSpans(
        [
          { start: 0, end: 1 },
          { start: 0.5, end: 2 },
        ],
        { start: 0, end: 2 },
      ),
    ).toEqual([]);
  });

  it("finds nothing between chords that meet", () => {
    expect(
      chordlessSpans(
        [
          { start: 0, end: 1 },
          { start: 1, end: 2 },
        ],
        { start: 0, end: 2 },
      ),
    ).toEqual([]);
  });
});
