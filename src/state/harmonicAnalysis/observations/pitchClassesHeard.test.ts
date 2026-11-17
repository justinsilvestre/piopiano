import { describe, expect, it } from "vitest";
import { heardUpTo } from "#state/harmonicAnalysis/observations/heard.ts";
import { observe } from "#state/harmonicAnalysis/observations/observations.ts";
import { stepsOf } from "#state/harmonicAnalysis/observations/passageForTest.ts";
import { pitchClassesStruckBetween } from "#state/harmonicAnalysis/observations/pitchClassesHeard.ts";

const passage = observe(
  stepsOf([
    {
      at: 0,
      notes: [
        { name: "E5", length: 0.25 },
        { name: "C4", length: 1, hand: "LeftHand" },
      ],
    },
    { at: 0.25, notes: [{ name: "D5", length: 0.25 }] },
    { at: 0.5, notes: [{ name: "C5", length: 0.25 }] },
    { at: 0.75, notes: [{ name: "F#4", length: 0.25 }] },
  ]),
);

describe("pitchClassesStruckBetween", () => {
  it("gives the pitch classes struck in the range, from C up", () => {
    expect(pitchClassesStruckBetween(heardUpTo(passage, 3), 1, 3)).toEqual([
      0, 2,
    ]);
  });

  it("leaves out a pitch class struck only before the range", () => {
    expect(pitchClassesStruckBetween(heardUpTo(passage, 3), 1)).not.toContain(
      4,
    );
  });

  it("reaches no further than the latest event heard", () => {
    expect(pitchClassesStruckBetween(heardUpTo(passage, 2), 2, 4)).toEqual([0]);
  });

  it("gives nothing for an empty range", () => {
    expect(pitchClassesStruckBetween(heardUpTo(passage, 3), 2, 2)).toEqual([]);
  });

  it("gives the same answer however the rows were built up", () => {
    const later = observe(
      stepsOf([
        { at: 0, notes: [{ name: "G4", length: 1 }] },
        { at: 1, notes: [{ name: "A4", length: 1 }] },
      ]),
    );
    pitchClassesStruckBetween(heardUpTo(later, 0), 0);
    expect(pitchClassesStruckBetween(heardUpTo(later, 1), 0)).toEqual([7, 9]);
  });
});
