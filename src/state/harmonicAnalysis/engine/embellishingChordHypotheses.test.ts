import { describe, expect, it } from "vitest";
import {
  chords,
  labelsOf,
} from "#state/harmonicAnalysis/engine/chordsForTest.ts";

const tonic = ["C3", "E4", "G4", "C5"];

// In each passage a voice leaps as the tonic returns, which ends the dominant chord there rather than letting it take the tonic's notes as decorations.
describe("embellishing chords heard by the engine", () => {
  it("hears V⁴₃ between I and I⁶ as a passing chord", () => {
    const events = chords(
      tonic,
      ["D3", "F4", "G4", "B4"],
      ["E3", "C4", "E4", "C5"],
    );
    expect(labelsOf(events, "EmbellishingChord")).toContain("V⁴₃ passing");
  });

  it("hears vii°⁶ between two I chords as a neighbor chord", () => {
    const events = chords(tonic, ["D3", "F4", "B4"], ["C3", "E4", "G4"]);
    expect(labelsOf(events, "EmbellishingChord")).toContain("vii°⁶ neighbor");
  });

  it("hears no passing or neighbor chord where the bass leaps", () => {
    const events = chords(
      tonic,
      ["D3", "F4", "G4", "B4"],
      ["G2", "D4", "G4", "B4"],
    );
    expect(
      labelsOf(events, "EmbellishingChord").filter((label) =>
        /passing|neighbor/.test(label),
      ),
    ).toEqual([]);
  });
});

describe("six-four chords heard by the engine", () => {
  it("hears V⁶₄ between I and I⁶ as a passing six-four", () => {
    const events = chords(
      ["C3", "E4", "G4", "C5"],
      ["D3", "D4", "G4", "B4"],
      ["E3", "C4", "G4", "C5"],
    );
    expect(labelsOf(events, "EmbellishingChord")).toContain("G/D passing");
  });

  it("hears IV⁶₄ over the tonic's bass between two I chords as a pedal six-four", () => {
    const events = chords(
      ["C3", "E4", "G4", "C5"],
      ["C3", "F4", "A4", "C5"],
      ["C3", "E4", "G4", "C5"],
    );
    expect(labelsOf(events, "EmbellishingChord")).toContain("F/C pedal");
  });
});
