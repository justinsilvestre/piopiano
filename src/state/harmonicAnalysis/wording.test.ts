import { describe, expect, it } from "vitest";
import { kindName, likelihoodWord } from "#state/harmonicAnalysis/wording.ts";

describe("likelihoodWord", () => {
  it("calls a live reading near the top of the scale likely", () => {
    expect(likelihoodWord("Live", 0.7)).toBe("Likely");
  });

  it("calls a live reading in the middle of the scale plausible", () => {
    expect(likelihoodWord("Live", 0.4)).toBe("Plausible");
  });

  it("calls a live reading near the bottom of the scale doubtful", () => {
    expect(likelihoodWord("Live", 0.39)).toBe("Doubtful");
  });

  it("says that a reading is set aside, however likely it was", () => {
    expect(likelihoodWord("SetAside", 0.9)).toBe("Set aside");
  });

  it("says that a reading is ruled out", () => {
    expect(likelihoodWord("RuledOut", 0)).toBe("Ruled out");
  });
});

describe("kindName", () => {
  it("calls a reading that became likelier stronger", () => {
    expect(kindName("Strengthening")).toBe("Stronger");
  });

  it("says that a reading set aside and taken up again is back in the running", () => {
    expect(kindName("Recovery")).toBe("Back in the running");
  });

  it("says that a reading fits better where the notes meet more of its pattern", () => {
    expect(kindName("FitGain")).toBe("Fits better");
  });

  it("says that a reading fits worse where the notes meet less of its pattern", () => {
    expect(kindName("FitLoss")).toBe("Fits worse");
  });
});
