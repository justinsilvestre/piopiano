import { describe, expect, it } from "vitest";
import { chords } from "#state/harmonicAnalysis/engine/chordsForTest.ts";
import { engineAnalysisOf } from "#state/harmonicAnalysis/engineAnalysisForTest.ts";
import { mostLikelyInterpretationAt } from "#state/harmonicAnalysis/interpretation.ts";

/** C, D minor, C over E and F, over a bass rising by step from the tonic, then G in root position: C is held up to F, the pre-dominant before G. */
const risingToTheDominant = engineAnalysisOf(
  chords(
    ["C3", "E4", "G4", "C5"],
    ["D3", "F4", "A4", "D5"],
    ["E3", "G4", "C5", "E5"],
    ["F3", "A4", "C5", "F5"],
    ["G3", "B4", "D5", "G5"],
  ),
);

/** C, then G over D passing to C over E, then F. */
const passing = engineAnalysisOf(
  chords(
    ["C3", "E4", "G4", "C5"],
    ["D3", "G4", "B4", "D5"],
    ["E3", "G4", "C5", "E5"],
    ["F3", "A4", "C5", "F5"],
  ),
);

const members = (analysis: typeof passing, eventIndex: number) =>
  mostLikelyInterpretationAt(analysis, eventIndex)?.memberIds;

describe("interpretationClosure, through the most likely interpretation", () => {
  describe("for a tonic held across the chords the interpretation takes", () => {
    it("takes the held harmony, which does not compete with the chords it holds beneath", () => {
      expect(members(risingToTheDominant, 4)?.has("held:chord:0:C:3")).toBe(
        true,
      );
    });

    it("still takes the chords the harmony is held across", () => {
      expect(members(risingToTheDominant, 4)?.has("chord:1:Dm")).toBe(true);
    });
  });

  describe("for a tonic held across a passing chord", () => {
    it("takes the held harmony", () => {
      expect(members(passing, 3)?.has("held:chord:0:C:2")).toBe(true);
    });
  });
});
