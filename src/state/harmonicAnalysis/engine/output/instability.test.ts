import { describe, expect, it } from "vitest";
import { steps } from "#state/harmonicAnalysis/clementiSonatina/clementiSonatinaSteps.ts";
import { chords } from "#state/harmonicAnalysis/engine/chordsForTest.ts";
import { analyse } from "#state/harmonicAnalysis/engine/engine.ts";
import { snapshotsOf } from "#state/harmonicAnalysis/engine/engineForTest.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import type { TestEvent } from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";
import {
  type Instability,
  instabilityAt,
} from "#state/harmonicAnalysis/engine/output/instability.ts";
import {
  likeliestWayOfHearing,
  wayOfHearingThrough,
} from "#state/harmonicAnalysis/engine/ranking/wayOfHearing.ts";

const tonic = ["C3", "E4", "G4", "C5"];
const dominant = ["G2", "D4", "G4", "B4"];

/** The instability of an event, the last unless given, under the likeliest way of hearing once the whole passage is heard. */
function instabilityAtEnd(
  events: readonly TestEvent[],
  event = events.length - 1,
): Instability {
  const snapshot = snapshotsOf(events).at(-1);
  if (snapshot === undefined) throw new Error("The passage is empty.");
  const way = likeliestWayOfHearing(snapshot.rankings);
  return instabilityAt(snapshot.heard, snapshot.hypotheses, way, event);
}

/** The instability of an event under the likeliest way of hearing as the passage leaves it, or as first heard. */
function instabilityOn(
  snapshots: ReturnType<typeof analyse>,
  event: number,
  isFirstHearing = false,
): Instability | undefined {
  const snapshot = isFirstHearing ? snapshots[event] : snapshots.at(-1);
  return (
    snapshot &&
    instabilityAt(
      snapshot.heard,
      snapshot.hypotheses,
      likeliestWayOfHearing(snapshot.rankings),
      event,
    )
  );
}

describe("instabilityAt", () => {
  describe("on a tonic triad in root position", () => {
    it("is 0 with the root on top", () => {
      expect(instabilityAtEnd(chords(tonic)).total).toBe(0);
    });

    it("is 1 with the third on top", () => {
      expect(instabilityAtEnd(chords(["C3", "G4", "C5", "E5"])).total).toBe(1);
    });
  });

  describe("at the goal of a cadence", () => {
    it("is 0 for a perfect authentic cadence", () => {
      expect(instabilityAtEnd(chords(tonic, dominant, tonic)).total).toBe(0);
    });

    it("is 1 for an imperfect authentic cadence with the third on top", () => {
      expect(
        instabilityAtEnd(chords(tonic, dominant, ["C3", "G4", "C5", "E5"]))
          .total,
      ).toBe(1);
    });

    it("is 5 or more for a half cadence", () => {
      expect(
        instabilityAtEnd(chords(tonic, ["F3", "F4", "A4", "C5"], dominant))
          .total,
      ).toBeGreaterThanOrEqual(5);
    });

    it("is 7 for a deceptive cadence", () => {
      expect(
        instabilityAtEnd(chords(tonic, dominant, ["A2", "C4", "E4", "A4"]))
          .total,
      ).toBe(7);
    });
  });

  describe("on a note outside the chord", () => {
    it("counts 3 for a note of the scale", () => {
      const events = [
        ...chords(tonic),
        { at: 0.25, notes: [{ name: "D5", length: 0.25 }] },
      ];
      expect(instabilityAtEnd(events).notes?.items).toContainEqual(
        expect.objectContaining({ kind: "NoteOutsideChord", amount: 3 }),
      );
    });

    it("counts 4 for a note outside the scale", () => {
      const events = [
        ...chords(tonic),
        { at: 0.25, notes: [{ name: "C#5", length: 0.25 }] },
      ];
      expect(instabilityAtEnd(events).notes?.items).toContainEqual(
        expect.objectContaining({ kind: "NoteOutsideScale", amount: 4 }),
      );
    });
  });

  it("counts 1 for a chord's seventh", () => {
    const events = chords(tonic, ["G2", "D4", "F4", "B4"]);
    expect(instabilityAtEnd(events).notes?.items).toContainEqual(
      expect.objectContaining({ kind: "Seventh", amount: 1 }),
    );
  });

  it("counts 2 for the third in the bass", () => {
    const events = chords(
      tonic,
      ["E3", "G4", "C5"],
      ["F3", "A4", "C5"],
      ["G3", "B4", "D5"],
    );
    expect(instabilityAtEnd(events, 1).notes?.items).toContainEqual(
      expect.objectContaining({ kind: "BassOnThirdOrFifth", amount: 2 }),
    );
  });
});

describe("instabilityAt on the opening of Clementi's Sonatina", () => {
  const observations = observe(steps);
  const snapshots = analyse(observations);
  const eventAt = (measure: number, beat: number) =>
    observations.events.findIndex(
      (event) =>
        event.measureNumber === measure &&
        event.onset === event.measureStart + (beat - 1) / 4,
    );
  const eventsOf = (measures: readonly number[]) =>
    observations.events.flatMap((event, index) =>
      measures.includes(event.measureNumber) ? [index] : [],
    );

  const last = snapshots.at(-1);
  const way = last && wayOfHearingThrough(last.rankings, "key:0:G");
  /** The instability of an event as the whole passage leaves it, in the way of hearing that takes the G major offered beside C major. */
  const inGMajor = (event: number) =>
    last && way && instabilityAt(last.heard, last.hypotheses, way, event);

  /** Hearings that follow from a textbook rule about the place. Each test cites the source and page, and stays a hard test. */
  describe("from a source", () => {
    // Kostka, Payne & Almén, p. 135: the cadential I⁶₄ is no tonic triad; with the V it delays, it acts as the dominant.
    it("measures the cadential six-four of measure 7 as the dominant it embellishes, in the way of hearing that takes G major", () => {
      expect(
        inGMajor(eventAt(7, 3))?.chord?.items.map((each) => each.kind),
      ).toEqual(["EmbellishedAwayFromTonic"]);
    });

    // Kostka, Payne & Almén, p. 272: a secondary function chord works as it would in the key of the chord it is applied to.
    it("measures the F♯ chord of measure 6 against the chord it is applied to, as first heard", () => {
      expect(
        instabilityOn(snapshots, eventAt(6, 4), true)?.chord?.items.map(
          (each) => each.kind,
        ),
      ).toEqual(["ChordAwayFromTarget", "TargetAwayFromTonic"]);
    });
  });

  /**
   * Hearings reviewed by ear in this project, with no source found for them.
   * A test that a reading is offered stays hard. A test that a reading is preferred, or that another is absent, gives way to a change backed by a source that speaks to this place.
   */
  describe("reviewed by ear", () => {
    describe("as the whole passage leaves it, in the way of hearing that takes the G major offered beside C major", () => {
      it("puts the goal of the cadence in measure 8 7 away from the home key", () => {
        expect(inGMajor(eventAt(8, 1))?.key?.sum).toBe(7);
      });

      it("puts the goal of the cadence in measure 8 at rest in its key", () => {
        expect(inGMajor(eventAt(8, 1))?.chord?.sum).toBe(0);
      });

      it("puts the dominant of measure 7 5 away from its tonic", () => {
        expect(inGMajor(eventAt(7, 4))?.chord?.sum).toBe(5);
      });

      it("stands the cadential six-four of measure 7 level with or above the dominant after it", () => {
        expect(inGMajor(eventAt(7, 3))?.total).toBeGreaterThanOrEqual(
          inGMajor(eventAt(7, 4))?.total ?? Infinity,
        );
      });
    });

    describe("as first heard", () => {
      it("keeps measures 1 to 3 at 3 or below", () => {
        expect(
          Math.max(
            ...eventsOf([1, 2, 3]).map(
              (event) => instabilityOn(snapshots, event, true)?.total ?? 0,
            ),
          ),
        ).toBeLessThanOrEqual(3);
      });

      it("holds the half cadence of measure 4 at 5 or more", () => {
        expect(
          Math.min(
            ...eventsOf([4]).map(
              (event) => instabilityOn(snapshots, event, true)?.total ?? 0,
            ),
          ),
        ).toBeGreaterThanOrEqual(5);
      });

      it("leaves the chord band absent before any chord is heard", () => {
        expect(instabilityOn(snapshots, 0, true)?.chord).toBeUndefined();
      });
    });
  });
});
