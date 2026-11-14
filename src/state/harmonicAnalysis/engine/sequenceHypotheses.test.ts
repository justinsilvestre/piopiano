import { describe, expect, it } from "vitest";
import {
  chords,
  labelsOf,
} from "#state/harmonicAnalysis/engine/chordsForTest.ts";

describe("sequences heard by the engine", () => {
  it("hears roots falling by fifths as a descending-fifths sequence", () => {
    const events = chords(
      ["C3", "E4", "G4", "C5"],
      ["F2", "F4", "A4", "C5"],
      ["B2", "D4", "F4", "B4"],
      ["E3", "E4", "G4", "B4"],
      ["A2", "E4", "A4", "C5"],
    );
    expect(labelsOf(events, "Sequence")).toContain(
      "Descending-fifths sequence",
    );
  });

  it("hears first-inversion triads falling by step as parallel sixth chords", () => {
    const events = chords(
      ["E3", "G4", "C5"],
      ["D3", "F4", "B4"],
      ["C3", "E4", "A4"],
      ["B2", "D4", "G4"],
    );
    expect(labelsOf(events, "Sequence")).toContain("Parallel sixth chords");
  });

  it("hears no sequence in three chords alone", () => {
    const events = chords(
      ["C3", "E4", "G4", "C5"],
      ["F2", "F4", "A4", "C5"],
      ["B2", "D4", "F4", "B4"],
    );
    expect(labelsOf(events, "Sequence")).toEqual([]);
  });

  it("hears roots rising by fifths through major triads as an ascending-fifths sequence", () => {
    const events = chords(
      ["F2", "F4", "A4", "C5"],
      ["C3", "E4", "G4", "C5"],
      ["G2", "D4", "G4", "B4"],
      ["D3", "D4", "F#4", "A4"],
      ["A2", "E4", "A4", "C#5"],
    );
    expect(labelsOf(events, "Sequence")).toContain("Ascending-fifths sequence");
  });
});
