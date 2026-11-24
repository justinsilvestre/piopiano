import { describe, expect, it } from "vitest";
import {
  correctedAnalysis,
  correctedHarmoniesTable,
} from "./analysis-errata.ts";
import { readRomanText } from "./read-roman-text.ts";

const K330_2_DT =
  "/corpus/Piano_Sonatas/Mozart,_Wolfgang_Amadeus/K330/2/analysis_DT.txt";

const K310_3_DT =
  "/corpus/Piano_Sonatas/Mozart,_Wolfgang_Amadeus/K310/3/analysis_DT.txt";

const K311_3_DT =
  "/corpus/Piano_Sonatas/Mozart,_Wolfgang_Amadeus/K311/3/analysis_DT.txt";

const K311_3_DCML =
  "/corpus/Piano_Sonatas/Mozart,_Wolfgang_Amadeus/K311/3/analysis.txt";

/** The shape of the error: a copy of the opening placed after a passage in the parallel minor, with no key restated. */
const copiedAfterMinor = [
  "m0 F: I",
  "m1 I b3 V7",
  "m2 f: i",
  "m3-4 = m1-2",
].join("\n");

describe("correctedAnalysis", () => {
  it("leaves a file with no known error as it is", () => {
    expect(
      correctedAnalysis("/corpus/other/analysis.txt", "m41-60 = m1-20"),
    ).toBe("m41-60 = m1-20");
  });

  it("restates F major where DT's K330/2 copies the opening back", () => {
    const read = readRomanText(
      correctedAnalysis(K330_2_DT, "m0 F: I\nm1 I\nm2 f: i\nm41-60 = m1-20"),
    );
    expect(read.labels.find((each) => each.measure === 41)?.key.mode).toBe(
      "Major",
    );
  });

  it("writes A major where DT's K310/3 starts its A-major theme without a key", () => {
    const read = readRomanText(
      correctedAnalysis(K310_3_DT, "m1 a: i\nm2 V\nm143 I\nm144 ii"),
    );
    expect(read.labels.find((each) => each.measure === 143)?.key.mode).toBe(
      "Major",
    );
  });

  it("reads such a copy in the key in effect where it is placed, without a correction", () => {
    const read = readRomanText(copiedAfterMinor);
    expect(read.labels.find((each) => each.measure === 3)?.key.mode).toBe(
      "Minor",
    );
  });

  it("places DT's K311/3 return of the opening after the cadenza's two measures", () => {
    const read = readRomanText(
      correctedAnalysis(K311_3_DT, "m172 V7\nm174 I\nm175 V"),
    );
    expect(read.labels.map((each) => each.measure)).toEqual([172, 176, 177]);
  });

  it("places DCML's K311/3 return of the opening after the cadenza's two measures", () => {
    expect(correctedAnalysis(K311_3_DCML, "m173 V\nm174 I")).toBe(
      "m173 V\nm176 I",
    );
  });

  it("moves the measures of DCML's K311/3 table the same way", () => {
    expect(correctedHarmoniesTable(K311_3_DCML, "mc\tmn\n177\t174")).toBe(
      "mc\tmn\n177\t176",
    );
  });

  it("leaves the table of a movement with no such error as it is", () => {
    expect(correctedHarmoniesTable(K310_3_DT, "mc\tmn\n177\t174")).toBe(
      "mc\tmn\n177\t174",
    );
  });
});
