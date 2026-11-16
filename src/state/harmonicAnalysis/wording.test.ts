import { describe, expect, it } from "vitest";
import type { Hypothesis } from "#state/harmonicAnalysis/analysis.ts";
import { passingTone } from "#state/harmonicAnalysis/patterns/embellishment.ts";
import {
  kindName,
  likelihoodWord,
  readingName,
} from "#state/harmonicAnalysis/wording.ts";

const reading = (links: Partial<Hypothesis>): Hypothesis => ({
  id: "",
  layer: "Melody",
  label: "",
  claim: "",
  ...links,
});

describe("readingName", () => {
  it("spells out a note's role from the pattern the analysis names, with the abbreviation after it", () => {
    expect(readingName(reading({ label: "P", pattern: passingTone }))).toBe(
      "Passing tone (P)",
    );
  });

  it("spells out a note's role from its abbreviation when the analysis names no pattern", () => {
    expect(readingName(reading({ label: "N" }))).toBe("Neighbor tone (N)");
  });

  it("keeps a label of the notes row that it cannot spell out", () => {
    expect(readingName(reading({ label: "2–3" }))).toBe("2–3");
  });

  it("names a reading of any other row by its label", () => {
    expect(readingName(reading({ layer: "Harmony", label: "C/G" }))).toBe(
      "C/G",
    );
  });
});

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
