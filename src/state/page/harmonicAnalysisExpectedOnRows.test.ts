import { describe, expect, it } from "vitest";
import { engineClementiSonatina } from "#state/harmonicAnalysis/engineClementiSonatina.ts";
import { expectationsOnRows } from "#state/page/harmonicAnalysisExpectedOnRows.ts";

const analysis = engineClementiSonatina();
const last = analysis.events.length - 1;
const onRow = (
  eventIndex: number,
  row: Parameters<Map<string, unknown>["get"]>[0],
) => expectationsOnRows(analysis, eventIndex, undefined).get(row as "Harmony");

/** Event 20 is the B on the third beat of measure 4, over the G-major chord; event 26 the downbeat of measure 5. */
describe("expectationsOnRows on Clementi's Sonatina", () => {
  it("draws the dominant's expected C on the chords row while it is open", () => {
    expect(
      onRow(20, "Harmony")?.open.map((bar) => bar.expectation.label),
    ).toEqual(["G to C"]);
  });

  it("draws an open expectation just past the cursor", () => {
    expect(onRow(20, "Harmony")?.open[0]?.start).toBe(
      analysis.events[21]?.onset,
    );
  });

  it("marks where the C-major chord met the dominant's expectation", () => {
    expect(onRow(26, "Harmony")?.marks.map((mark) => mark.at)).toEqual([
      analysis.events[26]?.onset,
    ]);
  });

  it("draws the return to the home key on the key row, still open at the end", () => {
    expect(
      onRow(last, "Key")?.open.map((bar) => bar.expectation.label),
    ).toEqual(["a return to C major"]);
  });

  it("draws at most two open expectations on a row", () => {
    expect(
      [...expectationsOnRows(analysis, 30, undefined).values()].every(
        (row) => row.open.length <= 2,
      ),
    ).toBe(true);
  });
});

describe("expectationsOnRows's marks", () => {
  it("sets marks that fall on the same note side by side", () => {
    const marks =
      expectationsOnRows(analysis, last, undefined).get("Cadence")?.marks ?? [];
    const atCadence = marks.filter(
      (mark) => mark.at === analysis.events[45]?.onset,
    );
    expect(atCadence.map((mark) => mark.besideOthers)).toEqual([0, 1]);
  });
});
