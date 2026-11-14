import { describe, expect, it } from "vitest";
import {
  chords,
  labelsOf,
} from "#state/harmonicAnalysis/engine/chordsForTest.ts";

const tonic = ["C3", "E4", "G4", "C5"];
const dominantOfDominant = ["D3", "F#4", "A4", "D5"];

describe("tonicizations heard by the engine", () => {
  it("hears V/V leading to V as V tonicized", () => {
    const events = chords(tonic, dominantOfDominant, ["G2", "D4", "G4", "B4"]);
    expect(labelsOf(events, "Tonicization")).toContain("V tonicized");
  });

  it("hears no tonicization once V/V moves elsewhere", () => {
    const events = chords(tonic, dominantOfDominant, ["E3", "E4", "G4", "C5"]);
    expect(labelsOf(events, "Tonicization")).not.toContain("V tonicized");
  });
});
