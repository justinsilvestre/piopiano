import { describe, expect, it } from "vitest";
import { steps } from "#state/harmonicAnalysis/clementiSonatina/clementiSonatinaSteps.ts";
import { chords } from "#state/harmonicAnalysis/engine/chordsForTest.ts";
import {
  analyse,
  type Snapshot,
} from "#state/harmonicAnalysis/engine/engine.ts";
import { snapshotsOf } from "#state/harmonicAnalysis/engine/engineForTest.ts";
import { reachesAt } from "#state/harmonicAnalysis/engine/expectations/expectationsForTest.ts";
import { progressionExpectations } from "#state/harmonicAnalysis/engine/expectations/expectationsOfProgressions.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";

const I = ["C3", "E4", "G4", "C5"];
const ii6 = ["F3", "F4", "A4", "D5"];
const IV = ["F3", "F4", "A4", "C5"];
const V = ["G2", "D4", "G4", "B4"];
const I64 = ["G2", "C4", "E4", "G4"];

/** The snapshot after the last of the half-note chords, each written from the bass up. */
const heardAfter = (...rows: readonly (readonly string[])[]) =>
  snapshotsOf(chords(...rows)).at(-1) as Snapshot;

const raised = (snapshot: Snapshot, id: string) =>
  progressionExpectations(
    snapshot.heard,
    snapshot.hypotheses,
    reachesAt(snapshot),
  ).find((each) => each.id === id);

const outcomesOf = (snapshot: Snapshot, id: string) =>
  raised(snapshot, id)?.answers.map((each) => each.outcome);

const clementi = analyse(observe(steps)).at(-1) as Snapshot;

const PREDOMINANT = "predominant-leads-to-dominant:numeral:chord:1:Dm:C";

describe("progressionExpectations", () => {
  describe("of a predominant", () => {
    it("names its chord and the dominant it expects", () => {
      expect(
        raised(
          clementi,
          "predominant-leads-to-dominant:numeral:chord:39-41:Am:G",
        )?.label,
      ).toBe("ii⁶ to V");
    });

    it("is met by V", () => {
      expect(
        outcomesOf(
          heardAfter(I, IV, ii6, V),
          "predominant-leads-to-dominant:numeral:chord:2:Dm:C",
        ),
      ).toEqual(["Met"]);
    });

    // ii⁶ is followed by IV offered behind it as well, and each releases the expectation.
    it("passes to another subdominant chord that follows", () => {
      expect([
        ...new Set(
          outcomesOf(
            heardAfter(I, IV, ii6, V),
            "predominant-leads-to-dominant:numeral:chord:1-2:F:C",
          ),
        ),
      ]).toEqual(["Released"]);
    });

    it("is gone against by the tonic", () => {
      expect(outcomesOf(heardAfter(I, ii6, I), PREDOMINANT)).toEqual([
        "GoneAgainst",
      ]);
    });
  });

  describe("of a progression under way", () => {
    it("stays open while its last function has not come", () => {
      expect(
        outcomesOf(
          heardAfter(I, V),
          "tonic-dominant-tonic:progression:TonicDominantTonic:numeral:chord:0-1:C:C",
        ),
      ).toEqual([]);
    });

    it("is gone against by the chord that breaks it off", () => {
      expect(
        outcomesOf(
          heardAfter(I, IV, I),
          "tonic-subdominant-dominant-tonic:progression:TonicSubdominantDominantTonic:numeral:chord:0:C:C",
        ),
      ).toEqual(["GoneAgainst"]);
    });

    it("is met by the tonic after a cadential six-four and its V", () => {
      expect(
        outcomesOf(
          heardAfter(I, IV, I64, V, I),
          "tonic-subdominant-dominant-tonic:progression:TonicSubdominantDominantTonic:numeral:chord:0:C:C",
        ),
      ).toEqual(["Met"]);
    });
  });

  /** Hearings of Clementi's Sonatina, Op. 36 No. 1, that follow from a textbook rule about the place. Each test cites the source and page, and stays a hard test. */
  describe("on the opening of Clementi's Sonatina, from a source", () => {
    // Kostka, Payne & Almén, p. 135: between ii⁶ and V, a cadential I⁶₄ delays the V, and the two together act as the dominant.
    it("is met, for the predominant of measure 7, by the tonic six-four before the cadence", () => {
      expect(
        raised(
          clementi,
          "predominant-leads-to-dominant:numeral:chord:39-41:Am:G",
        )?.answers.filter(
          (each) =>
            each.by.kind === "Reading" &&
            each.by.hypothesisId === "chord:41-43:G",
        ),
      ).toEqual([
        {
          outcome: "Met",
          at: 41,
          by: { kind: "Reading", hypothesisId: "chord:41-43:G" },
        },
      ]);
    });

    // Kostka, Payne & Almén, p. 99: a tonic prolonged through a four-measure phrase that ends on V, followed by a second phrase beginning on the tonic, makes a large I–V–I.
    it("is met, for the progression under way from measure 1, where the tonic returns in measure 5", () => {
      expect(
        raised(
          clementi,
          "tonic-dominant-tonic:progression:TonicDominantTonic:numeral:chord:0-18:C:C",
        )?.answers,
      ).toEqual([
        {
          outcome: "Met",
          at: 26,
          by: { kind: "Reading", hypothesisId: "numeral:chord:26:C:C" },
        },
      ]);
    });
  });
});
