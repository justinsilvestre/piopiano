import { describe, expect, it } from "vitest";
import { correctedAnalysis } from "./analysis-errata.ts";
import { readRomanText } from "./read-roman-text.ts";

const K330_2_DT =
  "/corpus/Piano_Sonatas/Mozart,_Wolfgang_Amadeus/K330/2/analysis_DT.txt";

const K310_3_DT =
  "/corpus/Piano_Sonatas/Mozart,_Wolfgang_Amadeus/K310/3/analysis_DT.txt";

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
});
