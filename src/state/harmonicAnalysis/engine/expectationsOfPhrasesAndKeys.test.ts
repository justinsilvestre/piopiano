import { describe, expect, it } from "vitest";
import { steps } from "#state/harmonicAnalysis/clementiSonatinaSteps.ts";
import { chords } from "#state/harmonicAnalysis/engine/chordsForTest.ts";
import {
  analyse,
  type Snapshot,
} from "#state/harmonicAnalysis/engine/engine.ts";
import { snapshotsOf } from "#state/harmonicAnalysis/engine/engineForTest.ts";
import { reachesAt } from "#state/harmonicAnalysis/engine/expectationsForTest.ts";
import { phraseAndKeyExpectations } from "#state/harmonicAnalysis/engine/expectationsOfPhrasesAndKeys.ts";
import { observe } from "#state/harmonicAnalysis/observations/observations.ts";

const I = ["C3", "E4", "G4", "C5"];
const IV = ["F3", "F4", "A4", "C5"];
const V = ["G2", "D4", "G4", "B4"];
const V7 = ["G2", "F4", "G4", "B4"];
const vi = ["A2", "E4", "A4", "C5"];
const D7 = ["D3", "C4", "F#4", "A4"];
const I6 = ["E3", "E4", "G4", "C5"];

/** A phrase that moves from C major to a cadence in G major, then one that returns to C major. */
const thereAndBack = [I, IV, V, I, vi, D7, V, V, I6, D7, V, V, IV, V7, I, I];

const raised = (snapshot: Snapshot, id: string) =>
  phraseAndKeyExpectations(
    snapshot.heard,
    snapshot.hypotheses,
    reachesAt(snapshot),
  ).find((each) => each.id === id);

const clementi = analyse(observe(steps)).at(-1) as Snapshot;

describe("phraseAndKeyExpectations", () => {
  describe("of a key taken up after the start", () => {
    it("names the key it expects a cadence in", () => {
      expect(
        raised(clementi, "new-key-confirmed-by-cadence:key:35:G")?.label,
      ).toBe("a cadence in G major");
    });

    it("is met by the Clementi's second phrase, whose cadence confirms G major", () => {
      expect(
        raised(clementi, "new-key-confirmed-by-cadence:key:35:G")?.answers,
      ).toEqual([
        {
          outcome: "Met",
          at: 45,
          by: { kind: "Reading", hypothesisId: "phrase:26:45" },
        },
      ]);
    });

    it("takes for granted the key the passage began in when it expects a return", () => {
      expect(
        raised(clementi, "return-to-main-key:key:35:G:key:0:C")?.presumes,
      ).toEqual(["key:0:C"]);
    });

    it("leaves the return open while the music stays away", () => {
      expect(
        raised(clementi, "return-to-main-key:key:35:G:key:0:C")?.answers,
      ).toEqual([]);
    });

    // C major is heard going on beside the confirmed G major, so it opens anew only where the F♮ of the V⁷, outside G's scale, shows the return.
    it("is met by a later key in the key the passage began in, from where a note shows the return", () => {
      const snapshot = snapshotsOf(chords(...thereAndBack)).at(-1) as Snapshot;
      expect(
        raised(snapshot, "return-to-main-key:key:2:G:key:0:C")?.answers,
      ).toEqual([
        {
          outcome: "Met",
          at: 13,
          by: { kind: "Reading", hypothesisId: "key:13:C" },
        },
      ]);
    });
  });
});
