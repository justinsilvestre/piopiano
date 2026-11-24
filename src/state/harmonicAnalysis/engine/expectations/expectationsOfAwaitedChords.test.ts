import { describe, expect, it } from "vitest";
import { steps } from "#state/harmonicAnalysis/clementiSonatina/clementiSonatinaSteps.ts";
import { chords } from "#state/harmonicAnalysis/engine/chordsForTest.ts";
import {
  analyse,
  type Snapshot,
} from "#state/harmonicAnalysis/engine/engine.ts";
import { snapshotsOf } from "#state/harmonicAnalysis/engine/engineForTest.ts";
import { reachesAt } from "#state/harmonicAnalysis/engine/expectations/expectationsForTest.ts";
import { awaitedChordExpectations } from "#state/harmonicAnalysis/engine/expectations/expectationsOfAwaitedChords.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";

const I = ["C3", "E4", "G4", "C5"];
const ii6 = ["F3", "F4", "A4", "D5"];
const IV = ["F3", "F4", "A4", "C5"];
const V = ["G2", "D4", "G4", "B4"];
const sixFour = ["G2", "E4", "G4", "C5"];
const VofV = ["D3", "D4", "F#4", "A4"];

/** The snapshot after the last of the half-note chords, each written from the bass up. */
const heardAfter = (...rows: readonly (readonly string[])[]) =>
  snapshotsOf(chords(...rows)).at(-1) as Snapshot;

const raised = (snapshot: Snapshot, id: string) =>
  awaitedChordExpectations(
    snapshot.heard,
    snapshot.hypotheses,
    reachesAt(snapshot),
  ).find((each) => each.id === id);

const outcomesOf = (snapshot: Snapshot, id: string) =>
  raised(snapshot, id)?.answers.map((each) => each.outcome);

const clementi = analyse(observe(steps)).at(-1) as Snapshot;

describe("awaitedChordExpectations", () => {
  describe("of a cadential six-four", () => {
    const OPENED = "cadential-six-four:embellishing:six-four:2:C:Cadential";

    it("expects V while the six-four sounds", () => {
      expect(raised(heardAfter(I, ii6, sixFour), OPENED)?.label).toBe(
        "I⁶₄ to V",
      );
    });

    it("stays open while the six-four sounds", () => {
      expect(outcomesOf(heardAfter(I, ii6, sixFour), OPENED)).toEqual([]);
    });

    it("is met by V over the same bass", () => {
      expect(
        outcomesOf(
          heardAfter(I, ii6, sixFour, V),
          "cadential-six-four:embellishing:six-four:2:C:Cadential",
        ),
      ).toEqual(["Met"]);
    });

    it("is gone against by each reading of a chord other than V", () => {
      expect(
        outcomesOf(
          heardAfter(I, ii6, sixFour, IV),
          "cadential-six-four:embellishing:six-four:2:C:Cadential",
        ),
      ).toEqual(["GoneAgainst"]);
    });
  });

  describe("of a tonicization", () => {
    it("names the applied chord and its goal", () => {
      expect(
        raised(clementi, "tonicization:tonicization:numeral:chord:35-37:F♯ø7:C")
          ?.label,
      ).toBe("viiø⁷/V to V");
    });

    it("is gone against when the applied chord goes elsewhere", () => {
      expect(
        outcomesOf(
          heardAfter(I, VofV, I),
          "tonicization:tonicization:numeral:chord:1:D:C",
        ),
      ).toEqual(["GoneAgainst"]);
    });

    it("is met by a cadential six-four that delays the V the applied chord leads to", () => {
      expect(
        raised(
          heardAfter(I, VofV, sixFour, V),
          "tonicization:tonicization:numeral:chord:1:D:C",
        )
          ?.answers.filter(
            (each) =>
              each.by?.kind === "Reading" &&
              each.by.hypothesisId === "chord:2-3:C",
          )
          .map((each) => each.outcome),
      ).toEqual(["Met"]);
    });
  });

  /** Hearings of Clementi's Sonatina, Op. 36 No. 1, that follow from a textbook rule about the place. Each test cites the source and page, and stays a hard test. */
  describe("on the opening of Clementi's Sonatina, from a source", () => {
    // Kostka, Payne & Almén, p. 135: the cadential I⁶₄ resolves to a root-position V.
    it("is met, for the cadential six-four of measure 7, by the dominant after it", () => {
      expect(
        raised(
          clementi,
          "cadential-six-four:embellishing:six-four:41:G:Cadential",
        )?.answers,
      ).toEqual([
        {
          outcome: "Met",
          at: 43,
          by: { kind: "Reading", hypothesisId: "chord:43:D" },
        },
      ]);
    });

    // Kostka, Payne & Almén, p. 276: a secondary leading-tone chord such as viiø⁷/V resolves to the chord it tonicizes, its leading tone rising and its seventh falling.
    it("is met, for the applied chord of measure 6, by the dominant it leads to", () => {
      expect(
        raised(clementi, "tonicization:tonicization:numeral:chord:35-37:F♯ø7:C")
          ?.answers,
      ).toEqual([
        {
          outcome: "Met",
          at: 37,
          by: { kind: "Reading", hypothesisId: "chord:37:G" },
        },
      ]);
    });
  });
});
