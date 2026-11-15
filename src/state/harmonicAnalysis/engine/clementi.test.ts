/**
 * The engine on the opening of Clementi's Sonatina, Op. 36 No. 1, checked against the revisions the hand-written analysis shows
 * at the points the brief describes.
 */
import { describe, expect, it } from "vitest";
import { steps } from "#state/harmonicAnalysis/clementiSonatinaSteps.ts";
import { analyse } from "#state/harmonicAnalysis/engine/engine.ts";
import {
  changesAt,
  hypothesisAt,
  summaryOf,
} from "#state/harmonicAnalysis/engine/engineForTest.ts";
import { covers } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { observe } from "#state/harmonicAnalysis/observations/observations.ts";

const observations = observe(steps);
const snapshots = analyse(observations);

function eventAt(measure: number, beat: number): number {
  return observations.events.findIndex(
    (event) =>
      event.measureNumber === measure &&
      event.onset === event.measureStart + (beat - 1) / 4,
  );
}

const at = (measure: number, beat: number, id: string) =>
  hypothesisAt(snapshots, eventAt(measure, beat), id);

const changedAt = (measure: number, beat: number, id: string) =>
  changesAt(snapshots, eventAt(measure, beat), id);

/** The live hypotheses of a kind whose spans include the event, as the whole passage leaves them. */
const liveCovering = (event: number, kind: string) =>
  [...(snapshots.at(-1)?.hypotheses.values() ?? [])]
    .filter((each) => each.kind === kind && covers(each, event))
    .map((each) => each.id);

const M4 = eventAt(4, 1);
const F_SHARP = eventAt(6, 4);
const M8 = eventAt(8, 1);

describe("analyse on the opening of Clementi's Sonatina", () => {
  describe("in measures 1 and 2", () => {
    it("opens C major and A minor from the key signature on the first note", () => {
      expect([changedAt(1, 1, "key:0:C"), changedAt(1, 1, "key:0:Am")]).toEqual(
        [["Opened"], ["Opened"]],
      );
    });

    it("opens a C-major chord reaching back to the downbeat once the E is heard", () => {
      expect(at(1, 2, "chord:0:C")?.start).toBe(0);
    });

    it("opens an A-minor chord beside it", () => {
      expect(changedAt(1, 2, "chord:0:Am")).toEqual(["Opened"]);
    });

    it("hears the C-major chord as I in C major, apart from the key itself", () => {
      expect(at(1, 2, "numeral:chord:0:C:C")?.label).toBe("C: I");
    });

    it("strengthens the C-major chord at the G", () => {
      expect(changedAt(1, 3, "chord:0:C")).toEqual(["Strengthened"]);
    });

    it("sets aside the A-minor chord at the G", () => {
      expect(changedAt(1, 3, "chord:0:Am")).toEqual(["SetAside"]);
    });
  });

  describe("in measures 3 and 4", () => {
    it("opens the D in measure 3 as a possible passing tone while it sounds", () => {
      expect(at(3, 2, "melody:15:Passing")?.support).toBeCloseTo(2 / 3);
    });

    it("confirms the D as a passing tone once the C after it is heard", () => {
      expect(changedAt(3, 2.5, "melody:15:Passing")).toEqual(["Strengthened"]);
    });

    it("reclassifies the B in measure 3 from a possible passing tone to a neighbor tone", () => {
      expect([
        changedAt(3, 3.5, "melody:17:Passing"),
        changedAt(3, 3.5, "melody:17:Neighbor"),
      ]).toEqual([["Closed"], ["Strengthened"]]);
    });

    it("opens a half cadence in C major on the G-major chord of measure 4", () => {
      expect(changedAt(4, 1, `cadence:numeral:chord:${M4}:G:C:Half`)).toEqual([
        "Opened",
      ]);
    });

    it("rereads the opening C-major chord as IV once G major is considered", () => {
      expect(changedAt(4, 1, "numeral:chord:0:C:G")).toEqual([
        "Recontextualized",
      ]);
    });
  });

  describe("at the F♯ in measure 6", () => {
    it("weakens C major", () => {
      expect(changedAt(6, 4, "key:0:C")).toEqual(["Weakened"]);
    });

    it("hears the F♯ as part of a chord that leads to V in C major", () => {
      expect(at(6, 4, `numeral:chord:${F_SHARP}:F♯ø7:C`)?.label).toBe(
        "C: viiø⁷/V",
      );
    });

    it("considers G major beginning there", () => {
      expect(at(6, 4, `key:${F_SHARP}:G`)?.status).toBe("Open");
    });
  });

  describe("at the cadence in measure 8", () => {
    it("opens a perfect authentic cadence in G major", () => {
      expect(
        at(8, 1, `cadence:numeral:chord:${M8}:G:G:Authentic`)?.pattern.id,
      ).toBe("perfect-authentic-cadence");
    });

    it("keeps a half cadence in C major beside it", () => {
      expect(changedAt(8, 1, `cadence:numeral:chord:${M8}:G:C:Half`)).toEqual([
        "Opened",
      ]);
    });

    it("sets aside G major from measure 4 once C major returns in measure 5", () => {
      expect(changedAt(5, 1, `key:${M4}:G`)).toEqual(["SetAside"]);
    });

    it("keeps G major from the F♯ to the end", () => {
      expect(at(8, 1, `key:${F_SHARP}:G`)?.status).toBe("Open");
    });
  });

  describe("setting aside hypotheses that rivals account for much better", () => {
    it("sets aside A minor once the C-major chord returns in measure 2", () => {
      expect(changedAt(2, 1, "key:0:Am")).toEqual(["SetAside"]);
    });

    it("sets aside F major, with the C-major chord as its dominant, once its leading tone E falls to C in measure 2", () => {
      expect(changedAt(2, 2.5, "key:0:F")).toEqual(["SetAside"]);
    });

    it("sets aside one C-major chord through measure 6 partway through the G-major chord of measure 4", () => {
      expect(changedAt(4, 2.5, "chord:0:C")).toEqual(["SetAside"]);
    });

    it("hears a single key through measures 1 to 3", () => {
      expect(liveCovering(eventAt(3, 4.5), "Key")).toEqual(["key:0:C"]);
    });

    it("hears measure 4 as a single G-major chord", () => {
      expect(liveCovering(M4, "Chord")).toEqual(["chord:18:G"]);
    });

    it("hears the passage as a parallel period of two four-measure phrases", () => {
      expect(
        at(8, 1, "parallel-period:phrase-pair:phrase:0:18>phrase:26:45")
          ?.status,
      ).toBe("Open");
    });
  });

  it("does not read ahead: cutting the passage short leaves every earlier snapshot as it was", () => {
    const changed = snapshots.flatMap((snapshot, cut) =>
      summaryOf(analyse(observe(steps.slice(0, cut + 1))).at(-1)) ===
      summaryOf(snapshot)
        ? []
        : [cut],
    );
    expect(changed).toEqual([]);
  }, 60_000);
});
