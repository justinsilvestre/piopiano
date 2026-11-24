import { describe, expect, it } from "vitest";
import {
  isEndOf,
  noteEventCountOf,
} from "#state/harmonicAnalysis/analysisEnd.ts";
import { clementiSonatina } from "#state/harmonicAnalysis/clementiSonatina/clementiSonatina.ts";
import { engineAnalysisOf } from "#state/harmonicAnalysis/engineAnalysisForTest.ts";

const twoChords = () =>
  engineAnalysisOf([
    {
      at: 0,
      notes: [
        { name: "C4", length: 0.25 },
        { name: "E4", length: 0.25 },
        { name: "G4", length: 0.25 },
      ],
    },
    {
      at: 0.25,
      notes: [
        { name: "B3", length: 0.25 },
        { name: "D4", length: 0.25 },
        { name: "G4", length: 0.25 },
      ],
    },
  ]);

describe("isEndOf", () => {
  it("finds the end of the music after the last note", () => {
    expect(isEndOf(twoChords(), 2)).toBe(true);
  });

  it("does not take the last note for the end", () => {
    expect(isEndOf(twoChords(), 1)).toBe(false);
  });

  it("does not take a step that begins as the last note stops, such as a rest, for the end", () => {
    const last = clementiSonatina.events.length - 1;
    const rest = clementiSonatina.events[last]?.onset ?? 0;
    expect(isEndOf({ ...clementiSonatina, length: rest }, last)).toBe(false);
  });

  it("finds no end in an analysis written by hand", () => {
    expect(isEndOf(clementiSonatina, clementiSonatina.events.length - 1)).toBe(
      false,
    );
  });
});

describe("noteEventCountOf", () => {
  it("counts the notes and chords without the end of the music", () => {
    expect(noteEventCountOf(twoChords())).toBe(2);
  });

  it("counts every event of an analysis written by hand", () => {
    expect(noteEventCountOf(clementiSonatina)).toBe(
      clementiSonatina.events.length,
    );
  });
});
