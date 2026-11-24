import { describe, expect, it } from "vitest";
import { lineOf } from "#state/harmonicAnalysis/engine/observations/lineOf.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  stepsOf,
  type TestNote,
} from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";

const right = (name: string): TestNote => ({ name, length: 0.25 });
const left = (name: string): TestNote => ({
  name,
  length: 0.25,
  hand: "LeftHand",
});

/** C5 over C3, D5 over B2, then E5 over C3: the right hand's notes are 0, 2 and 4, and the left hand's 1, 3 and 5. */
const twoLines = observe(
  stepsOf(
    [
      ["C5", "C3"],
      ["D5", "B2"],
      ["E5", "C3"],
    ].map(([upper = "", lower = ""], index) => ({
      at: index / 4,
      notes: [right(upper), left(lower)],
    })),
  ),
);

describe("lineOf", () => {
  it("names a line's first note by its own id", () => {
    expect(lineOf(twoLines, 1)).toBe(1);
  });

  it("names a later note of a line by the id of the line's first note", () => {
    expect(lineOf(twoLines, 5)).toBe(1);
  });

  it("names notes of different lines differently", () => {
    expect(lineOf(twoLines, 4)).not.toBe(lineOf(twoLines, 5));
  });
});
