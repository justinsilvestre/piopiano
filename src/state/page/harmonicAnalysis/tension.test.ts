import { describe, expect, it } from "vitest";
import { engineClementiSonatina } from "#state/harmonicAnalysis/clementiSonatina/engineClementiSonatina.ts";
import type { TensionColumn } from "#state/harmonicAnalysis/hearing.ts";
import {
  type TensionRow,
  tensionRow,
  tensionUnitOver,
} from "#state/page/harmonicAnalysis/tension.ts";

const analysis = engineClementiSonatina();
const last = analysis.events.length - 1;

/** Event 45 is the downbeat of measure 8, where the cadence in G major comes to rest. The passage is heard in C major throughout, and measures 6 to 8 can also be heard in G major. */
describe("tensionRow on Clementi's Sonatina", () => {
  it("has a column for the note at the cursor", () => {
    expect(tensionRow(analysis, 10, undefined).columnAt(10)).toBeDefined();
  });

  it("has no column for a note after the cursor", () => {
    expect(tensionRow(analysis, 10, undefined).columnAt(11)).toBeUndefined();
  });

  it("keeps the most likely way of hearing behind a rival reading", () => {
    expect(tensionRow(analysis, last, "key:0:G").behindAt?.(45)?.key?.sum).toBe(
      0,
    );
  });

  it("keeps nothing behind the most likely way of hearing", () => {
    expect(tensionRow(analysis, last, undefined).behindAt).toBeUndefined();
  });

  /**
   * Hearings reviewed by ear in this project, with no source found for them.
   * A test that a reading is offered stays hard. A test that a reading is preferred, or that another is absent, gives way to a change backed by a source that speaks to this place.
   */
  describe("reviewed by ear", () => {
    it("puts the goal of the cadence in the home key, as C major is heard throughout", () => {
      expect(tensionRow(analysis, last, undefined).columnAt(45)?.key?.sum).toBe(
        0,
      );
    });

    it("measures the same note away from the home key under the rival reading in G major", () => {
      expect(tensionRow(analysis, last, "key:0:G").columnAt(45)?.key?.sum).toBe(
        7,
      );
    });

    it("puts the chord of the cadence's goal at rest in its key under the rival reading in G major", () => {
      expect(
        tensionRow(analysis, last, "key:0:G").columnAt(45)?.chord?.sum,
      ).toBe(0);
    });
  });
});

/** A column whose three bands add up to the given total, all of it in the key's band. */
const columnOf = (total: number): TensionColumn => ({
  key: { sum: total, items: [] },
  chord: undefined,
  notes: undefined,
});

const rowOf = (
  totals: readonly number[],
  behindTotals?: readonly number[],
): TensionRow => ({
  columnAt: (event) =>
    totals[event] === undefined ? undefined : columnOf(totals[event]),
  behindAt:
    behindTotals &&
    ((event) =>
      behindTotals[event] === undefined
        ? undefined
        : columnOf(behindTotals[event])),
});

describe("tensionUnitOver", () => {
  const scale = { rowHeight: 40, usualUnit: 2 };

  it("keeps the usual unit where every column fits the row", () => {
    expect(tensionUnitOver(rowOf([3, 10, 20]), { from: 0, to: 3 }, scale)).toBe(
      2,
    );
  });

  it("shrinks the unit so that the tallest column fills the row", () => {
    expect(tensionUnitOver(rowOf([3, 32, 20]), { from: 0, to: 3 }, scale)).toBe(
      1.25,
    );
  });

  it("counts only the columns over the events given", () => {
    expect(
      tensionUnitOver(rowOf([80, 10, 20]), { from: 1, to: 3 }, scale),
    ).toBe(2);
  });

  it("fits the most likely way's columns kept behind as well", () => {
    expect(
      tensionUnitOver(rowOf([3, 10], [3, 40]), { from: 0, to: 2 }, scale),
    ).toBe(1);
  });
});
