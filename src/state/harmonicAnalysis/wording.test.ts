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
  it("calls a live reading of the most likely way of hearing the passage the most likely", () => {
    expect(likelihoodWord("Live", "MostLikely")).toBe("Most likely");
  });

  it("calls a live reading close to the most likely nearly as likely", () => {
    expect(likelihoodWord("Live", "Close")).toBe("Nearly as likely");
  });

  it("calls a live reading behind the most likely less likely", () => {
    expect(likelihoodWord("Live", "Behind")).toBe("Less likely");
  });

  it("calls a live reading far behind the most likely far less likely", () => {
    expect(likelihoodWord("Live", "FarBehind")).toBe("Far less likely");
  });

  it("says that a reading is set aside, however it ranked", () => {
    expect(likelihoodWord("SetAside", "Close")).toBe("Set aside");
  });

  it("says that a reading is ruled out", () => {
    expect(likelihoodWord("RuledOut", "FarBehind")).toBe("Ruled out");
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
