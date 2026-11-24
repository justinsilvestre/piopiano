import { describe, expect, it } from "vitest";
import { hypothesisOf } from "#state/harmonicAnalysis/analysis.ts";
import { beliefIn } from "#state/harmonicAnalysis/belief.ts";
import { chords } from "#state/harmonicAnalysis/engine/chordsForTest.ts";
import { engineAnalysisOf } from "#state/harmonicAnalysis/engineAnalysisForTest.ts";
import {
  chordsTakenInFinder,
  endsOnItsHarmony,
  laneOf,
} from "#state/page/harmonicAnalysis/heldHarmony.ts";
import { interpretationFollowed } from "#state/page/harmonicAnalysis/interpretations.ts";

/** C, then F over C, then C again, a neighbor chord between two hearings of the tonic, then G over B. */
const neighbored = engineAnalysisOf(
  chords(
    ["C3", "E4", "G4", "C5"],
    ["C3", "F4", "A4", "C5"],
    ["C3", "E4", "G4", "C5"],
    ["B2", "D4", "G4", "D5"],
  ),
);

/** C, D minor, C over E and F, over a bass rising by step from the tonic, then G in root position. */
const risingToTheDominant = engineAnalysisOf(
  chords(
    ["C3", "E4", "G4", "C5"],
    ["D3", "F4", "A4", "D5"],
    ["E3", "G4", "C5", "E5"],
    ["F3", "A4", "C5", "F5"],
    ["G3", "B4", "D5", "G5"],
  ),
);

function takenInLabels(
  analysis: typeof neighbored,
  eventIndex: number,
  heldId: string,
): readonly string[] {
  const held = beliefIn(analysis, heldId, eventIndex);
  const memberIds = interpretationFollowed(
    analysis,
    eventIndex,
    undefined,
  )?.memberIds;
  if (held === undefined) return [];
  return chordsTakenInFinder(
    analysis,
    eventIndex,
    memberIds,
  )(held).map((chord) => chord.hypothesis.label);
}

describe("chordsTakenInFinder", () => {
  describe("for a tonic held across a neighbor chord", () => {
    it("takes in both hearings of the tonic and the chord between", () => {
      expect(takenInLabels(neighbored, 3, "held:chord:0-1:C:2")).toEqual([
        "C",
        "F/C",
        "C",
      ]);
    });

    it("takes in the tonic's return while it is still sounding", () => {
      expect(takenInLabels(neighbored, 2, "held:chord:0-1:C:2")).toEqual([
        "C",
        "F/C",
        "C",
      ]);
    });
  });

  describe("for a tonic held up to the dominant", () => {
    it("takes in the chords before the dominant, and not the dominant", () => {
      expect(takenInLabels(risingToTheDominant, 4, "held:chord:0:C:4")).toEqual(
        ["C", "Dm", "C/E", "F"],
      );
    });
  });
});

describe("laneOf", () => {
  it("draws a held harmony on the numerals row", () => {
    const held = hypothesisOf(neighbored, "held:chord:0-1:C:2");
    expect(held && laneOf(held)).toBe("Function");
  });

  it("draws a chord on the chords row", () => {
    const chord = hypothesisOf(neighbored, "chord:1-2:F");
    expect(chord && laneOf(chord)).toBe("Harmony");
  });
});

describe("endsOnItsHarmony", () => {
  it("holds for a tonic held until it returns", () => {
    const held = hypothesisOf(neighbored, "held:chord:0-1:C:2");
    expect(held && endsOnItsHarmony(neighbored, held)).toBe(true);
  });

  it("does not hold for a tonic held until the dominant arrives", () => {
    const held = hypothesisOf(risingToTheDominant, "held:chord:0:C:4");
    expect(held && endsOnItsHarmony(risingToTheDominant, held)).toBe(false);
  });
});
