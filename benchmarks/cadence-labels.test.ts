import { describe, expect, it } from "vitest";
import { dcmlHarmoniesFileOf, labelledCadencesOf } from "./cadence-labels";

const HEADER = "mc\tmn\tmn_onset\tlabel\tcadence";
const table = (...rows: readonly string[]) => [HEADER, ...rows].join("\n");

describe("labelledCadencesOf", () => {
  it("reads a cadence with its measure, its place in the measure, and its kind", () => {
    expect(labelledCadencesOf(table("5\t4\t1/4\tV|HC\tHC"))).toEqual([
      { measure: 4, offset: 0.25, kind: "HC" },
    ]);
  });

  it("leaves out labels without a cadence", () => {
    expect(labelledCadencesOf(table("5\t4\t0\tV\t"))).toEqual([]);
  });

  it("reads a measure's last ending only", () => {
    expect(
      labelledCadencesOf(table("10\t9\t0\tI|PAC\tPAC", "11\t9\t0\tI|IAC\tIAC")),
    ).toEqual([{ measure: 9, offset: 0, kind: "IAC" }]);
  });

  it("counts a cadence written on two staves once", () => {
    expect(
      labelledCadencesOf(table("10\t9\t0\tI|PAC\tPAC", "10\t9\t0\tI|PAC\tPAC")),
    ).toHaveLength(1);
  });

  it("leaves out kinds it does not know", () => {
    expect(labelledCadencesOf(table("10\t9\t0\tI\tXX"))).toEqual([]);
  });
});

describe("dcmlHarmoniesFileOf", () => {
  it("names the harmonies table of a Mozart movement", () => {
    expect(
      dcmlHarmoniesFileOf(
        JSON.stringify({
          analysis_source:
            "https://raw.githubusercontent.com/DCMLab/mozart_piano_sonatas/harmonies/K545-3.tsv",
        }),
      ),
    ).toBe("mozart_piano_sonatas/harmonies/K545-3.harmonies.tsv");
  });

  it("names the harmonies table of a Beethoven movement", () => {
    expect(
      dcmlHarmoniesFileOf(
        JSON.stringify({
          analysis_DCML_source:
            "https://raw.githubusercontent.com/DCMLab/beethoven_piano_sonatas/f131d6d/harmonies/21-1.tsv",
        }),
      ),
    ).toBe("beethoven_piano_sonatas/harmonies/21-1.harmonies.tsv");
  });

  it("names none for an analysis not taken from DCML", () => {
    expect(
      dcmlHarmoniesFileOf(JSON.stringify({ analysis_source: "elsewhere" })),
    ).toBeUndefined();
  });
});
