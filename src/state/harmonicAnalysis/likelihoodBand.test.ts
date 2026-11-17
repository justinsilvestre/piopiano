import { describe, expect, it } from "vitest";
import {
  bandOfLikelihood,
  bandOfShare,
} from "#state/harmonicAnalysis/likelihoodBand.ts";

describe("bandOfShare", () => {
  it("finds a reading with at least seven tenths of what it is up against close", () => {
    expect(bandOfShare(0.7)).toBe("Close");
  });

  it("finds a reading with at least four tenths behind", () => {
    expect(bandOfShare(0.4)).toBe("Behind");
  });

  it("finds a reading with less far behind", () => {
    expect(bandOfShare(0.39)).toBe("FarBehind");
  });
});

describe("bandOfLikelihood", () => {
  it("finds a reading of full likelihood the most likely", () => {
    expect(bandOfLikelihood(1)).toBe("MostLikely");
  });

  it("finds a reading short of full likelihood in the band of its share", () => {
    expect(bandOfLikelihood(0.99)).toBe("Close");
  });
});
