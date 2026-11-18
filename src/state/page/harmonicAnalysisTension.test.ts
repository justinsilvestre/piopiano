import { describe, expect, it } from "vitest";
import { engineClementiSonatina } from "#state/harmonicAnalysis/engineClementiSonatina.ts";
import { tensionRow } from "#state/page/harmonicAnalysisTension.ts";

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
    expect(tensionRow(analysis, last, "key:0:G").columnAt(45)?.chord?.sum).toBe(
      0,
    );
  });

  it("keeps the most likely way of hearing behind a rival reading", () => {
    expect(tensionRow(analysis, last, "key:0:G").behindAt?.(45)?.key?.sum).toBe(
      0,
    );
  });

  it("keeps nothing behind the most likely way of hearing", () => {
    expect(tensionRow(analysis, last, undefined).behindAt).toBeUndefined();
  });
});
