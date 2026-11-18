import { describe, expect, it } from "vitest";
import { changesBetween } from "#state/harmonicAnalysis/engine/changes.ts";
import type { EmbellishmentHypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { patternOfRole } from "#state/harmonicAnalysis/patterns/embellishment.ts";

function passingTone(
  changed: Partial<EmbellishmentHypothesis>,
): EmbellishmentHypothesis {
  return {
    kind: "Embellishment",
    id: "melody:3:Passing",
    layer: "Melody",
    label: "P",
    claim: "",
    pattern: patternOfRole("Passing"),
    start: 2,
    end: undefined,
    status: "Open",
    fit: 0.5,
    restsOn: [],
    reasons: [],
    noteId: 3,
    role: "Passing",
    beforeMidi: 60,
    ...changed,
  };
}

function kindsAfter(
  earlier: EmbellishmentHypothesis,
  later: EmbellishmentHypothesis,
): readonly string[] {
  return changesBetween(
    new Map([[earlier.id, earlier]]),
    new Map([[later.id, later]]),
    6,
  ).map((change) => change.kind);
}

describe("changesBetween", () => {
  describe("for an embellishing tone", () => {
    it("bounds its span when its reach passes with no answer", () => {
      expect(kindsAfter(passingTone({}), passingTone({ end: 6 }))).toEqual([
        "Bounded",
      ]);
    });

    it("bounds its span when it ends with its fit unchanged, as a pedal point does", () => {
      expect(
        kindsAfter(
          passingTone({ fit: 1 }),
          passingTone({ fit: 1, end: 6, status: "Ended" }),
        ),
      ).toEqual(["Bounded"]);
    });

    it("tells only the change of fit when the next note confirms it", () => {
      expect(
        kindsAfter(
          passingTone({}),
          passingTone({ fit: 1, end: 6, status: "Ended" }),
        ),
      ).toEqual(["FitRaised"]);
    });
  });
});
