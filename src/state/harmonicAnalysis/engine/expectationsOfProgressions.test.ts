import { describe, expect, it } from "vitest";
import { steps } from "#state/harmonicAnalysis/clementiSonatinaSteps.ts";
import { chords } from "#state/harmonicAnalysis/engine/chordsForTest.ts";
import {
  analyse,
  type Snapshot,
} from "#state/harmonicAnalysis/engine/engine.ts";
import { snapshotsOf } from "#state/harmonicAnalysis/engine/engineForTest.ts";
import { progressionExpectations } from "#state/harmonicAnalysis/engine/expectationsOfProgressions.ts";
import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { observe } from "#state/harmonicAnalysis/observations/observations.ts";

const I = ["C3", "E4", "G4", "C5"];
const ii6 = ["F3", "F4", "A4", "D5"];
const IV = ["F3", "F4", "A4", "C5"];
const V = ["G2", "D4", "G4", "B4"];

/** The snapshot after the last of the half-note chords, each written from the bass up. */
const heardAfter = (...rows: readonly (readonly string[])[]) =>
  snapshotsOf(chords(...rows)).at(-1) as Snapshot;

const raised = (snapshot: Snapshot, id: string) =>
  progressionExpectations(snapshot.heard, snapshot.hypotheses).find(
    (each) => each.id === id,
  );

const outcomesOf = (snapshot: Snapshot, id: string) =>
  raised(snapshot, id)?.answers.map((each) => each.outcome);

const clementi = analyse(observe(steps)).at(-1) as Snapshot;

const PREDOMINANT = "predominant-leads-to-dominant:numeral:chord:1:Dm:C";

describe("progressionExpectations", () => {
  describe("of a predominant", () => {
    it("names its chord and the dominant it expects", () => {
      expect(
        raised(clementi, "predominant-leads-to-dominant:numeral:chord:39:Am:G")
          ?.label,
      ).toBe("ii⁶ to V");
    });

    it("is met by the tonic six-four before the cadence in measure 7 of the Clementi", () => {
      expect(
        raised(clementi, "predominant-leads-to-dominant:numeral:chord:39:Am:G")
          ?.answers,
      ).toEqual([
        {
          outcome: "Met",
          at: 41,
          by: { kind: "Reading", hypothesisId: "chord:41-43:G" },
        },
      ]);
    });

    it("is met by V", () => {
      expect(
        outcomesOf(
          heardAfter(I, IV, ii6, V),
          "predominant-leads-to-dominant:numeral:chord:2:Dm:C",
        ),
      ).toEqual(["Met"]);
    });

    it("passes to another subdominant chord that follows", () => {
      expect(
        outcomesOf(
          heardAfter(I, IV, ii6, V),
          "predominant-leads-to-dominant:numeral:chord:1-2:F:C",
        ),
      ).toEqual(["Released"]);
    });

    it("is gone against by the tonic", () => {
      expect(outcomesOf(heardAfter(I, ii6, I), PREDOMINANT)).toEqual([
        "GoneAgainst",
      ]);
    });
  });

  describe("of a progression under way", () => {
    const TONIC_DOMINANT_TONIC =
      "tonic-dominant-tonic:progression:TonicDominantTonic:numeral:chord:0-18:C:C";

    it("is met where the tonic returns in measure 5 of the Clementi", () => {
      expect(raised(clementi, TONIC_DOMINANT_TONIC)?.answers).toEqual([
        {
          outcome: "Met",
          at: 26,
          by: { kind: "Reading", hypothesisId: "numeral:chord:26:C:C" },
        },
      ]);
    });

    it("stays open while its last function has not come", () => {
      expect(
        outcomesOf(
          heardAfter(I, V),
          "tonic-dominant-tonic:progression:TonicDominantTonic:numeral:chord:0-1:C:C",
        ),
      ).toEqual([]);
    });

    // The engine keeps a progression that a chord of another function follows open, so a closed one is written out here.
    it("is gone against by the chord that follows once it is closed", () => {
      const snapshot = heardAfter(I, V, IV);
      const id = "progression:TonicDominantTonic:numeral:chord:0-1:C:C";
      const progression = snapshot.hypotheses.get(id) as Hypothesis;
      const closed: Snapshot = {
        ...snapshot,
        hypotheses: new Map([
          ...snapshot.hypotheses,
          [id, { ...progression, status: "Closed" }],
        ]),
      };
      expect(outcomesOf(closed, `tonic-dominant-tonic:${id}`)).toEqual([
        "GoneAgainst",
      ]);
    });
  });
});
