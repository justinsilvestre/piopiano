import { describe, expect, it } from "vitest";
import { handRest, note, resting, step } from "#state/fixtures.ts";
import { heardAt } from "#state/harmonicAnalysis/heard.ts";

describe("heardAt", () => {
  it("names the notes each hand strikes, from the lowest up", () => {
    const heard = heardAt(
      step(0, 0, [
        note("RightHand", 67),
        note("RightHand", 64),
        note("LeftHand", 48),
      ]),
    );
    expect(heard).toBe("Right hand: E and G. Left hand: C.");
  });

  it("names a note doubled at the octave once", () => {
    expect(
      heardAt(step(0, 0, [note("LeftHand", 36), note("LeftHand", 48)])),
    ).toBe("Left hand: C.");
  });

  it("writes three or more notes as a list", () => {
    const chord = [60, 64, 67].map((midi) => note("RightHand", midi));
    expect(heardAt(step(0, 0, chord))).toBe("Right hand: C, E, and G.");
  });

  it("writes a raised note with a sharp", () => {
    expect(heardAt(step(0, 0, [note("RightHand", 66)]))).toBe(
      "Right hand: F♯.",
    );
  });

  it("says that a hand holds a note tied from before", () => {
    const held = { ...note("LeftHand", 48), tiedFromPrevious: true };
    expect(heardAt(step(0, 0, [note("RightHand", 64), held]))).toBe(
      "Right hand: E. The left hand holds C.",
    );
  });

  it("says that a hand rests where its rest begins", () => {
    const withRest = {
      ...step(0, 0, [note("RightHand", 64)]),
      rests: [handRest("LeftHand", "Quarter")],
    };
    expect(heardAt(withRest)).toBe("Right hand: E. The left hand rests.");
  });

  it("says that no note is struck at a step of rests", () => {
    expect(heardAt(resting(0, 0, [handRest("RightHand", "Quarter")]))).toBe(
      "No new note. The right hand rests.",
    );
  });
});
