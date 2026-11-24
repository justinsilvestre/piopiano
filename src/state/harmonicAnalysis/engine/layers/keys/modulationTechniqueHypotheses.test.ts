import { describe, expect, it } from "vitest";
import {
  chords,
  labelsOf,
} from "#state/harmonicAnalysis/engine/chordsForTest.ts";
import type { TestEvent } from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";

/** A single line of eighth notes, with nothing sounding beside it. */
const line = (...names: readonly string[]): readonly TestEvent[] =>
  names.map((name, index) => ({
    at: index / 8,
    notes: [{ name, length: 1 / 8 }],
  }));

const I = ["C3", "E4", "G4", "C5"];
const IV = ["F3", "F4", "A4", "C5"];
const V = ["G2", "D4", "G4", "B4"];
const D = ["D3", "D4", "F#4", "A4"];

/** Two cadences in C major, long enough to set the key before the music moves on. */
const inC = [I, IV, V, I, I, IV, V, I];

describe("ways of modulating heard by the engine", () => {
  it("hears a descending-fifths sequence carrying C major to G major as a sequential modulation", () => {
    const events = chords(
      ...inC,
      ["C3", "E4", "G4", "C5"],
      ["F2", "F4", "A4", "C5"],
      ["B2", "D4", "F4", "B4"],
      ["E3", "E4", "G4", "B4"],
      ["A2", "E4", "A4", "C5"],
      ["D3", "D4", "F#4", "A4"],
      ["G2", "D4", "G4", "B4"],
      ...[D, V, D, V, I, D, V],
    );
    expect(labelsOf(events, "Succession")).toContain(
      "C major → G major (sequential)",
    );
  });

  it("hears a single line moving from C major to G major as a monophonic modulation", () => {
    const events = line(
      ...["C4", "E4", "G4", "C5", "E5", "C5", "G4", "E4"],
      ...["F4", "A4", "C5", "A4", "G4", "B4", "D5", "B4"],
      ...["C4", "E4", "G4", "C5", "E5", "C5", "G4", "E4"],
      ...["A4", "E4", "C4", "A3", "C4", "E4", "A4", "C5"],
      ...["D5", "A4", "F#4", "D4", "F#4", "A4", "D5", "F#5"],
      ...["G5", "D5", "B4", "G4", "D4", "G4", "B4", "D5"],
      ...["C5", "A4", "F#4", "D4", "F#4", "A4", "C5", "F#5"],
      ...["G5", "D5", "B4", "G4", "D4", "G4", "B4", "D5"],
    );
    expect(labelsOf(events, "Succession")).toContain(
      "C major → G major (monophonic)",
    );
  });

  it("hears the chord a modulation turns on as its pivot chord", () => {
    const events = chords(
      ...inC,
      ["A2", "E4", "A4", "C5"],
      ...[D, V, D, V, I, D, V],
    );
    expect(labelsOf(events, "Succession")).toContain("Am pivot");
  });
});
