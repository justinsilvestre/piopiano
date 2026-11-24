import { describe, expect, it } from "vitest";
import {
  type LineNote,
  previousInLine,
  previousInPart,
} from "#state/harmonicAnalysis/engine/observations/melodicLines.ts";

function note(
  id: number,
  midi: number,
  start: number,
  end = start + 1,
  voice = 1,
): LineNote {
  return { id, midi, start, end, hand: "RightHand", voice };
}

describe("previousInLine", () => {
  it("links the notes of one voice in order", () => {
    const links = previousInLine([note(0, 60, 0), note(1, 62, 1)]);
    expect(links.get(1)).toBe(0);
  });

  it("keeps notated voices apart", () => {
    const links = previousInLine([note(0, 60, 0, 1, 1), note(1, 62, 1, 2, 2)]);
    expect(links.has(1)).toBe(false);
  });

  it("splits notes struck together into lines by register", () => {
    const links = previousInLine([
      note(0, 72, 0),
      note(1, 60, 0),
      note(2, 59, 1),
      note(3, 74, 1),
    ]);
    expect([links.get(3), links.get(2)]).toEqual([0, 1]);
  });

  it("continues the line whose latest note is nearest in pitch", () => {
    const links = previousInLine([
      note(0, 72, 0),
      note(1, 60, 0),
      note(2, 62, 1),
    ]);
    expect(links.get(2)).toBe(1);
  });

  it("starts a new line for a note that follows a long silence", () => {
    const links = previousInLine([note(0, 60, 0, 0.5), note(1, 62, 2)]);
    expect(links.has(1)).toBe(false);
  });

  it("continues a recent line rather than an older one that ended at the same pitch", () => {
    const links = previousInLine([
      note(0, 69, 0, 0.25),
      note(1, 60, 0, 0.25),
      note(2, 62, 0.25, 0.5),
      note(3, 64, 0.5, 0.75),
      note(4, 67, 0.75, 1),
      note(5, 69, 1),
    ]);
    expect(links.get(5)).toBe(4);
  });

  it("starts a new line for a leap of twenty semitones or more", () => {
    const links = previousInLine([note(0, 60, 0), note(1, 80, 1)]);
    expect(links.has(1)).toBe(false);
  });

  it("continues a line across a leap of less than twenty semitones", () => {
    const links = previousInLine([note(0, 60, 0), note(1, 79, 1)]);
    expect(links.get(1)).toBe(0);
  });
});

describe("previousInPart", () => {
  it("continues the voice across a long silence", () => {
    const links = previousInPart([note(0, 60, 0, 0.5), note(1, 62, 2)]);
    expect(links.get(1)).toBe(0);
  });
});
