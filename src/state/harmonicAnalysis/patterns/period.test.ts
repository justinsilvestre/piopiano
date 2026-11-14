import { describe, expect, it } from "vitest";
import { phrasePairOf } from "#state/harmonicAnalysis/patterns/period.ts";

describe("phrasePairOf", () => {
  it("makes a period of a half cadence answered by a perfect authentic one", () => {
    expect(phrasePairOf("Half", "PerfectAuthentic").id).toBe("period");
  });

  it("makes a period of an imperfect authentic cadence answered by a perfect one", () => {
    expect(phrasePairOf("ImperfectAuthentic", "PerfectAuthentic").id).toBe(
      "period",
    );
  });

  it("makes no period where the first phrase ends with a perfect authentic cadence", () => {
    expect(phrasePairOf("PerfectAuthentic", "PerfectAuthentic").id).toBe(
      "phrase-pair-not-period",
    );
  });

  it("makes no period where the second phrase ends with a half cadence", () => {
    expect(phrasePairOf("ImperfectAuthentic", "Half").id).toBe(
      "phrase-pair-not-period",
    );
  });

  it("leaves a half cadence answered by an imperfect authentic one a phrase pair", () => {
    expect(phrasePairOf("Half", "ImperfectAuthentic").id).toBe("phrase-pair");
  });
});
