import { describe, expect, it } from "vitest";
import { lasting, note, step, tied } from "#state/fixtures.ts";
import { notesStruckAt } from "#state/page/harmonicAnalysis/sound.ts";

describe("notesStruckAt", () => {
  it("gives the notes of both hands that begin at each step", () => {
    const steps = [step(0, 0, [note("RightHand", 72), note("LeftHand", 48)])];
    expect(notesStruckAt(steps)[0]?.map((struck) => struck.midi)).toEqual([
      72, 48,
    ]);
  });

  it("leaves out a note held over from an earlier step", () => {
    const steps = [step(0, 0, [tied("RightHand", 72), note("LeftHand", 48)])];
    expect(notesStruckAt(steps)[0]?.map((struck) => struck.midi)).toEqual([48]);
  });

  it("sounds a longer note for longer", () => {
    const struck = notesStruckAt([
      step(0, 0, [lasting(0.25, "RightHand", 72)]),
      step(1, 0.25, [lasting(1, "RightHand", 72)]),
    ]);
    expect(struck.map((notes) => notes[0]?.durationSeconds)).toEqual([
      0.6, 2.4,
    ]);
  });

  it("sounds even the shortest note long enough to hear its pitch", () => {
    const steps = [step(0, 0, [lasting(1 / 32, "RightHand", 72)])];
    expect(notesStruckAt(steps)[0]?.[0]?.durationSeconds).toBe(0.5);
  });
});
