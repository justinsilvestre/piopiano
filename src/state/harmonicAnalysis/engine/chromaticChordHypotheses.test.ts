import { describe, expect, it } from "vitest";
import {
  chords,
  labelsOf,
} from "#state/harmonicAnalysis/engine/chordsForTest.ts";

const cMinorTonic = ["C3", "Eb4", "G4", "C5"];
const dominant = ["G2", "D4", "G4", "B4"];

describe("chromatic chords heard by the engine", () => {
  it("hears A♭, C, E♭, F♯ in C minor as a German augmented sixth", () => {
    const events = chords(cMinorTonic, ["Ab2", "C4", "Eb4", "F#4"], dominant);
    expect(labelsOf(events, "Numeral")).toContain("Cm: Ger⁺⁶");
  });

  it("hears A♭ and C with F♯ in C minor as an Italian augmented sixth", () => {
    const events = chords(cMinorTonic, ["Ab2", "C4", "F#4"], dominant);
    expect(labelsOf(events, "Numeral")).toContain("Cm: It⁺⁶");
  });

  it("hears D♭ major over F in C minor as the Neapolitan sixth", () => {
    const events = chords(cMinorTonic, ["F2", "Db4", "Ab4", "F4"], dominant);
    expect(labelsOf(events, "Numeral")).toContain("Cm: ♭II⁶");
  });

  it("hears a major tonic in C minor as a Picardy third", () => {
    const events = chords(cMinorTonic, dominant, ["C3", "E4", "G4", "C5"]);
    expect(labelsOf(events, "EmbellishingChord")).toContain("Picardy third");
  });

  it("hears a diminished seventh over C between two C-major chords as a common-tone diminished seventh", () => {
    const events = chords(
      ["C3", "E4", "G4", "C5"],
      ["C3", "D#4", "F#4", "A4"],
      ["C3", "E4", "G4", "C5"],
    );
    expect(labelsOf(events, "EmbellishingChord")).toContain("CT°⁷");
  });
});

describe("strict chromatic sequences heard by the engine", () => {
  it("hears dominant sevenths falling by fifths, each of the same quality, as strict", () => {
    const events = chords(
      ["E2", "E3", "G#3", "D4"],
      ["A2", "E3", "G3", "C#4"],
      ["D3", "F#3", "A3", "C4"],
      ["G2", "F3", "B3", "D4"],
      ["C3", "E3", "G3", "C4"],
    );
    expect(labelsOf(events, "Sequence")).toContain(
      "Descending-fifths sequence, strict chromatic",
    );
  });

  it("hears G, B, F and A before C as a dominant ninth chord", () => {
    const events = chords(
      ["C3", "E4", "G4", "C5"],
      ["G2", "B3", "F4", "A4"],
      ["C3", "E4", "G4", "C5"],
    );
    expect(labelsOf(events, "Numeral")).toContain("C: V⁹");
  });
});
