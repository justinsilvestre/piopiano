import { describe, expect, it } from "vitest";
import { rankingsAt } from "#state/harmonicAnalysis/analysis.ts";
import { clementiSonatina } from "#state/harmonicAnalysis/clementiSonatina/clementiSonatina.ts";
import type { TestNote } from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";
import { engineAnalysisOf } from "#state/harmonicAnalysis/engineAnalysisForTest.ts";
import { notesAboveBassAt } from "#state/page/harmonicAnalysis/notesAboveBass.ts";

const right = (name: string, length: number): TestNote => ({ name, length });
const left = (name: string, length: number): TestNote => ({
  name,
  length,
  hand: "LeftHand",
});

/**
 * An Alberti bass on A3, D4, C4 and D4, played twice under an F♯5, then G5 over G3.
 * The chord is D major over A, so only each A3 is its real bass.
 */
const alberti = engineAnalysisOf([
  ...["A3", "D4", "C4", "D4", "A3", "D4", "C4", "D4"].map((name, index) => ({
    at: index / 8,
    notes: [left(name, 1 / 8), ...(index === 0 ? [right("F#5", 1)] : [])],
  })),
  { at: 1, notes: [right("G5", 1 / 4), left("G3", 1 / 4)] },
]);
const last = alberti.events.length - 1;

describe("notesAboveBassAt", () => {
  it("gives the notes an Alberti bass plays above the chord's real bass, as the chords on the best path hear them", () => {
    const chordIds = (rankingsAt(alberti, last)?.Harmony?.best ?? []).map(
      (segment) => segment.id,
    );
    const above = notesAboveBassAt(alberti, last, chordIds);
    expect(
      (alberti.notes ?? [])
        .filter((note) => above.has(note.id))
        .map((note) => note.midi),
    ).toEqual([62, 60, 62, 62, 60, 62]);
  });

  it("gives none for an analysis written by hand", () => {
    expect(notesAboveBassAt(clementiSonatina, 5, ["key-C"]).size).toBe(0);
  });
});
