import { describe, expect, it } from "vitest";
import type { Hypothesis } from "#state/harmonicAnalysis/analysis.ts";
import { entryOf } from "#state/harmonicAnalysis/patterns/chord.ts";
import { passingTone } from "#state/harmonicAnalysis/patterns/embellishment.ts";
import {
  answerName,
  kindName,
  labelShown,
  likelihoodChangeText,
  likelihoodWord,
  outcomeWords,
  readingName,
  strengthWords,
  weakerAnswerText,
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

  it("names a dominant minor ninth chord as it is shown", () => {
    expect(
      readingName(
        reading({
          layer: "Harmony",
          label: "F♭9",
          pattern: entryOf("DominantMinorNinth"),
        }),
      ),
    ).toBe("F7♭9");
  });

  it("names a reading of any other row by its label", () => {
    expect(readingName(reading({ layer: "Harmony", label: "C/G" }))).toBe(
      "C/G",
    );
  });
});

describe("labelShown", () => {
  const minorNinth = entryOf("DominantMinorNinth");

  it("writes a dominant minor ninth chord as a seventh chord with a lowered ninth", () => {
    expect(
      labelShown(
        reading({ layer: "Harmony", label: "F♭9", pattern: minorNinth }),
      ),
    ).toBe("F7♭9");
  });

  it("keeps the flat of a root spelled with one", () => {
    expect(
      labelShown(
        reading({ layer: "Harmony", label: "B♭♭9", pattern: minorNinth }),
      ),
    ).toBe("B♭7♭9");
  });

  it("keeps the bass after the symbol", () => {
    expect(
      labelShown(
        reading({ layer: "Harmony", label: "F♭9/A", pattern: minorNinth }),
      ),
    ).toBe("F7♭9/A");
  });

  it("keeps the label of a dominant ninth chord on a flat root", () => {
    expect(
      labelShown(
        reading({
          layer: "Harmony",
          label: "F♭9",
          pattern: entryOf("DominantNinth"),
        }),
      ),
    ).toBe("F♭9");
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

describe("likelihoodChangeText", () => {
  it("says how likely a reading is, out of 100", () => {
    expect(likelihoodChangeText(0.5)).toBe("Likelihood 50 out of 100");
  });

  it("says how far a reading rose with the note", () => {
    expect(likelihoodChangeText(1, 0.92)).toBe(
      "Likelihood 100 out of 100, up from 92 before this note",
    );
  });

  it("says how far a reading fell with the note", () => {
    expect(likelihoodChangeText(0.21, 0.29)).toBe(
      "Likelihood 21 out of 100, down from 29 before this note",
    );
  });

  it("says a reading stayed as likely when the change rounds away", () => {
    expect(likelihoodChangeText(0.501, 0.499)).toBe(
      "Likelihood 50 out of 100, unchanged by this note",
    );
  });
});

describe("outcomeWords", () => {
  it("says that an expectation not yet answered is still waiting", () => {
    expect(outcomeWords("Open")).toBe("still waiting");
  });
});

describe("strengthWords", () => {
  it("says that a condition of a definition holds by definition", () => {
    expect(strengthWords(undefined)).toBe("By definition");
  });
});

describe("answerName", () => {
  it("names an expectation met as resolved", () => {
    expect(answerName("Met")).toBe("Resolved");
  });

  it("names an expectation gone against as going another way", () => {
    expect(answerName("GoneAgainst")).toBe("Went another way");
  });
});

describe("weakerAnswerText", () => {
  it("says that a weaker expectation the music went against was not followed", () => {
    expect(weakerAnswerText("C to B", "GoneAgainst")).toBe(
      "A weaker expectation, C to B, was not followed.",
    );
  });
});
