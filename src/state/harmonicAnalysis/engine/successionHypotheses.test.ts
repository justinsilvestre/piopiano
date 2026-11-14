import { describe, expect, it } from "vitest";
import {
  chords,
  labelsOf,
} from "#state/harmonicAnalysis/engine/chordsForTest.ts";

const I = ["C3", "E4", "G4", "C5"];
const V = ["G2", "D4", "G4", "B4"];
const vi = ["A2", "C4", "E4", "A4"];
const E = ["E3", "E4", "G#4", "B4"];
const Ab = ["Ab2", "Eb4", "Ab4", "C5"];
const Eminor = ["E3", "E4", "G4", "B4"];
const iii6 = ["G2", "E4", "G4", "B4"];

describe("successions heard by the engine", () => {
  it("hears V–vi as a deceptive progression", () => {
    expect(labelsOf(chords(I, V, vi), "Succession")).toContain(
      "V–vi deceptive",
    );
  });

  it("hears no deceptive progression in V–I", () => {
    expect(labelsOf(chords(I, V, I), "Succession")).not.toContain(
      "V–I deceptive",
    );
  });

  it("hears C major and E major as chromatic mediants", () => {
    expect(labelsOf(chords(I, E), "Succession")).toContain("C–E");
  });

  it("hears three chords a major third apart as a mediant chain", () => {
    expect(labelsOf(chords(I, E, Ab), "Succession")).toContain(
      "Mediant chain C–E–A♭",
    );
  });

  it("hears C major and E minor in no chromatic mediant chain", () => {
    expect(
      labelsOf(chords(I, Eminor, I), "Succession").filter((each) =>
        each.startsWith("Mediant chain"),
      ),
    ).toEqual([]);
  });

  it("hears iii⁶ going to I as a dominant with a substituted sixth", () => {
    expect(labelsOf(chords(I, iii6, I), "Succession")).toContain(
      "V with substituted 6th",
    );
  });
});
