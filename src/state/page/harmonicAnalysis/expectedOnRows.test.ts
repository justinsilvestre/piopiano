import { describe, expect, it } from "vitest";
import { engineClementiSonatina } from "#state/harmonicAnalysis/clementiSonatina/engineClementiSonatina.ts";
import { chords } from "#state/harmonicAnalysis/engine/chordsForTest.ts";
import { analyse } from "#state/harmonicAnalysis/engine/engine.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import { stepsOf } from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";
import { toAnalysis } from "#state/harmonicAnalysis/engine/output/toAnalysis.ts";
import { expectationsOnRows } from "#state/page/harmonicAnalysis/expectedOnRows.ts";

const analysis = engineClementiSonatina();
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

  it("draws at most two open expectations on a row", () => {
    expect(
      [...expectationsOnRows(analysis, 30, undefined).values()].every(
        (row) => row.open.length <= 2,
      ),
    ).toBe(true);
  });
});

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
 * Chords in half notes: two phrases in C major, then one that moves through C minor to a cadence in E♭ major at event 15,
 * then one that returns to C major from event 16.
 */
const thereAndBackObserved = observe(
  stepsOf(
    chords(
      ...[I, IV, V7, I, I, IV, V7, I],
      ...[I, IV, i, iv, Bb7, Eb, Bb7, Eb],
      ...[VI, iv, ii, V7, I, IV, V7, I],
    ),
  ),
);
const thereAndBack = toAnalysis(
  { title: "", composer: "", excerpt: "", musicXml: "" },
  thereAndBackObserved,
  analyse(thereAndBackObserved),
);

describe("expectationsOnRows on a passage that moves to E♭ major and back", () => {
  it("draws the return to the home key on the key row, still open at the cadence in E♭ major", () => {
    expect(
      expectationsOnRows(thereAndBack, 15, undefined)
        .get("Key")
        ?.open.map((bar) => bar.expectation.label),
    ).toEqual(["a return to C major"]);
  });

  it("draws no cadence in E♭ major once the music has returned to C major", () => {
    expect(
      expectationsOnRows(thereAndBack, 23, undefined)
        .get("Cadence")
        ?.open.map((bar) => bar.expectation.label) ?? [],
    ).toEqual([]);
  });
});

describe("expectationsOnRows's marks", () => {
  it("sets marks that fall on the same note side by side", () => {
    const marks =
      expectationsOnRows(thereAndBack, 15, undefined).get("Function")?.marks ??
      [];
    const atDominant = marks.filter(
      (mark) => mark.at === thereAndBack.events[2]?.onset,
    );
    expect(atDominant.map((mark) => mark.besideOthers)).toEqual([0, 1]);
  });
});
