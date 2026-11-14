import { describe, expect, it } from "vitest";
import {
  type LineNote,
  previousInLine,
} from "#state/harmonicAnalysis/observations/melodicLines.ts";

function note(id: number, midi: number, onset: number, voice = 1): LineNote {
  return { id, midi, onset, hand: "RightHand", voice };
}

describe("previousInLine", () => {
  it("links the notes of one voice in order", () => {
    const links = previousInLine([note(0, 60, 0), note(1, 62, 1)]);
    expect(links.get(1)).toBe(0);
  });

  it("keeps notated voices apart", () => {
    const links = previousInLine([note(0, 60, 0, 1), note(1, 62, 1, 2)]);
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
});
