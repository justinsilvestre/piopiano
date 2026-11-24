import { describe, expect, it } from "vitest";
import { chords } from "#state/harmonicAnalysis/engine/chordsForTest.ts";
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import { snapshotsOf } from "#state/harmonicAnalysis/engine/engineForTest.ts";
import { reachesAt } from "#state/harmonicAnalysis/engine/expectations/expectationsForTest.ts";
import { phraseAndKeyExpectations } from "#state/harmonicAnalysis/engine/expectations/expectationsOfPhrasesAndKeys.ts";

const I = ["C3", "E4", "G4", "C5"];
const IV = ["F3", "F4", "A4", "C5"];
const V7 = ["G2", "F4", "G4", "B4"];
const ii = ["D3", "F4", "A4", "D5"];
const i = ["C3", "Eb4", "G4", "C5"];
const iv = ["F3", "F4", "Ab4", "C5"];
const VI = ["Ab2", "Eb4", "Ab4", "C5"];
const Bb7 = ["Bb2", "F4", "Ab4", "D5"];
const Eb = ["Eb3", "G4", "Bb4", "Eb5"];

/**
 * Two phrases in C major, then one that moves through C minor to a cadence in E♭ major, then one that returns to C major.
 * E♭ major is far enough from C major that C major is no longer offered while the music stays in E♭ major.
 */
const thereAndBack = [
  ...[I, IV, V7, I, I, IV, V7, I],
  ...[I, IV, i, iv, Bb7, Eb, Bb7, Eb],
  ...[VI, iv, ii, V7, I, IV, V7, I],
];
const AWAY = "key:9:E♭";

const raised = (snapshot: Snapshot, id: string) =>
  phraseAndKeyExpectations(
    snapshot.heard,
    snapshot.hypotheses,
    reachesAt(snapshot),
  ).find((each) => each.id === id);

const snapshots = snapshotsOf(chords(...thereAndBack));
const last = snapshots.at(-1) as Snapshot;
const atCadenceAway = snapshots[15] as Snapshot;

describe("phraseAndKeyExpectations", () => {
  describe("of a key taken up after the start", () => {
    it("names the key it expects a cadence in", () => {
      expect(raised(last, `new-key-confirmed-by-cadence:${AWAY}`)?.label).toBe(
        "a cadence in E♭ major",
      );
    });

    it("is met by the phrase whose cadence confirms the key", () => {
      expect(
        raised(last, `new-key-confirmed-by-cadence:${AWAY}`)?.answers,
      ).toEqual([
        {
          outcome: "Met",
          at: 15,
          by: { kind: "Reading", hypothesisId: "phrase:9:15" },
        },
      ]);
    });

    it("takes for granted the key the passage began in when it expects a return", () => {
      expect(
        raised(last, `return-to-main-key:${AWAY}:key:0:C`)?.presumes,
      ).toEqual(["key:0:C"]);
    });

    it("is not met while the music stays away", () => {
      expect(
        raised(
          atCadenceAway,
          `return-to-main-key:${AWAY}:key:0:C`,
        )?.answers.some((each) => each.outcome === "Met"),
      ).toBe(false);
    });

    it("is met by a later key in the key the passage began in, from where the return begins", () => {
      expect(
        raised(last, `return-to-main-key:${AWAY}:key:0:C`)?.answers,
      ).toContainEqual({
        outcome: "Met",
        at: 16,
        by: { kind: "Reading", hypothesisId: "key:16:C" },
      });
    });

    it("is taken over by a later key in another key", () => {
      expect(
        raised(last, `return-to-main-key:${AWAY}:key:0:C`)?.answers.some(
          (each) =>
            each.outcome === "Released" &&
            each.by?.kind === "Reading" &&
            !each.by.hypothesisId.endsWith(":C"),
        ),
      ).toBe(true);
    });
  });
});
