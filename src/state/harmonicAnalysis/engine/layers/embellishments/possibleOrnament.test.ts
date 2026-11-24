import { describe, expect, it } from "vitest";
import { isPossibleOrnament } from "#state/harmonicAnalysis/engine/layers/embellishments/possibleOrnament.ts";
import { heardUpTo } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  stepsOf,
  type TestEvent,
} from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";

/** A melody in the right hand, each note lasting until the next, at the given times in whole notes. */
const line = (...placed: readonly [number, string][]): TestEvent[] =>
  placed.map(([at, name], index) => ({
    at,
    notes: [{ name, length: (placed[index + 1]?.[0] ?? at + 1 / 4) - at }],
  }));

/** Whether the first note of the melody is a possible ornament once the given number of its notes are heard. */
function isFirstAnOrnament(events: readonly TestEvent[], heardCount: number) {
  const heard = heardUpTo(observe(stepsOf(events)), heardCount - 1);
  const [first] = heard.notes;
  return first !== undefined && isPossibleOrnament(heard, first);
}

describe("isPossibleOrnament", () => {
  it("holds for a note that a step follows within a beat", () => {
    expect(isFirstAnOrnament(line([0, "C5"], [1 / 8, "B4"]), 2)).toBe(true);
  });

  it("holds for a note that a half step follows within a beat", () => {
    expect(isFirstAnOrnament(line([0, "C5"], [1 / 8, "C#5"]), 2)).toBe(true);
  });

  it("fails for a note that a leap follows", () => {
    expect(isFirstAnOrnament(line([0, "C5"], [1 / 8, "G4"]), 2)).toBe(false);
  });

  it("fails for a note repeated", () => {
    expect(isFirstAnOrnament(line([0, "C5"], [1 / 8, "C5"]), 2)).toBe(false);
  });

  it("fails for a note that a step follows only after more than a beat", () => {
    expect(isFirstAnOrnament(line([0, "C5"], [1 / 2, "B4"]), 2)).toBe(false);
  });

  it("fails for a note whose line has not gone on yet", () => {
    expect(isFirstAnOrnament(line([0, "C5"], [1 / 8, "B4"]), 1)).toBe(false);
  });
});
