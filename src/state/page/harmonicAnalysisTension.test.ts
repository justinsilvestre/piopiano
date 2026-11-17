import { describe, expect, it } from "vitest";
import { engineClementiSonatina } from "#state/harmonicAnalysis/engineClementiSonatina.ts";
import { tensionRow } from "#state/page/harmonicAnalysisTension.ts";

const analysis = engineClementiSonatina();
const last = analysis.events.length - 1;

/** Event 45 is the downbeat of measure 8, where the cadence in G major comes to rest. Measures 6 to 8 can also be heard in C major from event 35. */
describe("tensionRow on Clementi's Sonatina", () => {
  it("has a column for each note up to the cursor", () => {
    expect(tensionRow(analysis, 10, undefined).columns).toHaveLength(11);
  });

  it("puts the cadence in G major away from the home key, as G major is heard by then", () => {
    expect(tensionRow(analysis, last, undefined).columns[45]?.key?.sum).toBe(7);
  });

  it("puts the chord of the cadence's goal at rest in its key", () => {
    expect(tensionRow(analysis, last, undefined).columns[45]?.chord?.sum).toBe(
      0,
    );
  });

  it("measures the same note from C major under the rival reading of the key", () => {
    expect(tensionRow(analysis, last, "key:35:C").columns[45]?.key?.sum).toBe(
      0,
    );
  });

  it("keeps the most likely way of hearing behind a rival reading", () => {
    expect(tensionRow(analysis, last, "key:35:C").behind?.[45]?.key?.sum).toBe(
      7,
    );
  });

  it("keeps nothing behind the most likely way of hearing", () => {
    expect(tensionRow(analysis, last, undefined).behind).toBeUndefined();
  });
});
