import { describe, expect, it } from "vitest";
import { heardUpTo } from "#state/harmonicAnalysis/observations/heard.ts";
import { continuationInVoice } from "#state/harmonicAnalysis/observations/impliedVoice.ts";
import { observe } from "#state/harmonicAnalysis/observations/observations.ts";
import {
  melody,
  stepsOf,
} from "#state/harmonicAnalysis/observations/passageForTest.ts";

/** The note that continues the first note's voice once the whole melody is heard, and the event that shows it. */
function continuationOfFirst(...names: readonly string[]) {
  const passage = observe(stepsOf(melody(...names)));
  const [first] = passage.notes;
  const found =
    first && continuationInVoice(heardUpTo(passage, names.length - 1), first);
  return found && { id: found.note.id, at: found.at };
}

describe("continuationInVoice", () => {
  it("is not known before the next note of the line is heard", () => {
    expect(continuationOfFirst("F5")).toBeUndefined();
  });

  it("is the next note of the line where that is a step away", () => {
    expect(continuationOfFirst("F5", "E5", "G4")).toEqual({ id: 1, at: 1 });
  });

  it("is the next note of the line where that repeats the note", () => {
    expect(continuationOfFirst("F5", "F5")).toEqual({ id: 1, at: 1 });
  });

  describe("when the line leaps away", () => {
    it("is not known while the line goes on leaping", () => {
      expect(continuationOfFirst("F5", "G4", "D5")).toBeUndefined();
    });

    it("is the first later note of the line a step from the note", () => {
      expect(continuationOfFirst("F5", "G4", "D5", "G4", "E5")).toEqual({
        id: 4,
        at: 4,
      });
    });

    it("is the note leapt to once the line moves on by step somewhere else", () => {
      expect(continuationOfFirst("F5", "G4", "A4")).toEqual({ id: 1, at: 2 });
    });

    it("is the note leapt to where a note comes back to its register only after the next measure", () => {
      expect(
        continuationOfFirst(
          ...["F5", "G4", "D5", "B4", "G4", "D5", "B4", "G4", "E5"],
        ),
      ).toEqual({ id: 1, at: 8 });
    });

    it("is not known before the next measure ends, while the line goes on leaping", () => {
      expect(
        continuationOfFirst(
          ...["F5", "G4", "D5", "B4", "G4", "D5", "B4", "G4"],
        ),
      ).toBeUndefined();
    });
  });
});
