import { describe, expect, it } from "vitest";
import { steps } from "#state/harmonicAnalysis/clementiSonatinaSteps.ts";
import { chords } from "#state/harmonicAnalysis/engine/chordsForTest.ts";
import {
  analyse,
  type Snapshot,
} from "#state/harmonicAnalysis/engine/engine.ts";
import { snapshotsOf } from "#state/harmonicAnalysis/engine/engineForTest.ts";
import { reachesAt } from "#state/harmonicAnalysis/engine/expectationsForTest.ts";
import { phraseExpectations } from "#state/harmonicAnalysis/engine/expectationsOfPhrases.ts";
import { observe } from "#state/harmonicAnalysis/observations/observations.ts";

const I = ["C3", "E4", "G4", "C5"];
const ii6 = ["F3", "F4", "A4", "D5"];
const ii = ["D3", "F4", "A4", "D5"];
const V = ["G2", "D4", "G4", "B4"];

/** Four measures of half-note chords ending on V. */
const toHalfCadence = [I, ii6, V, I, ["A2", "E4", "A4", "E5"], ii, V, V];

const raised = (snapshot: Snapshot, id: string) =>
  phraseExpectations(
    snapshot.heard,
    snapshot.hypotheses,
    reachesAt(snapshot),
  ).find((each) => each.id === id);

const clementi = analyse(observe(steps)).at(-1) as Snapshot;

const STRONGER_IN_CLEMENTI =
  "unstable-ending-answered-by-stronger:phrase:0:18:cadence:numeral:chord:18:G:C:Half";

describe("phraseExpectations", () => {
  describe("of a phrase under way", () => {
    it("stays open before any cadence", () => {
      const snapshot = snapshotsOf(chords(I, ii6, V)).at(-1) as Snapshot;
      expect(raised(snapshot, "phrase:phrase-begun:0")?.answers).toEqual([]);
    });

    it("is met at the half cadence of measure 4 of the Clementi by the phrase heard to it", () => {
      expect(raised(clementi, "phrase:phrase-begun:0")?.answers).toContainEqual(
        {
          outcome: "Met",
          at: 18,
          by: { kind: "Reading", hypothesisId: "phrase:0:18" },
        },
      );
    });
  });

  describe("of a phrase ending with a half cadence", () => {
    it("takes the half cadence for granted", () => {
      expect(raised(clementi, STRONGER_IN_CLEMENTI)?.presumes).toEqual([
        "cadence:numeral:chord:18:G:C:Half",
      ]);
    });

    it("is met by the perfect authentic cadence that ends the Clementi's second phrase", () => {
      expect(raised(clementi, STRONGER_IN_CLEMENTI)?.answers).toContainEqual({
        outcome: "Met",
        at: 45,
        by: { kind: "Reading", hypothesisId: "phrase:26:45" },
      });
    });

    it("is gone against by a second half cadence, whether the second phrase begins on the first one's goal or after it", () => {
      const snapshot = snapshotsOf(
        chords(...toHalfCadence, ...toHalfCadence),
      ).at(-1) as Snapshot;
      expect(
        raised(
          snapshot,
          "unstable-ending-answered-by-stronger:phrase:0:6:cadence:numeral:chord:6:G:C:Half",
        )?.answers.map((each) => each.outcome),
      ).toEqual(["GoneAgainst", "GoneAgainst"]);
    });
  });
});
