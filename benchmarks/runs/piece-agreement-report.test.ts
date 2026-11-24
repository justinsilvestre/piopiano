import { describe, expect, it } from "vitest";
import { alignmentWords, passageWords } from "./piece-agreement-report";

describe("passageWords", () => {
  it("names the last measure of a passage that stops early", () => {
    expect(passageWords(16)).toContain("to m16 in the experts' numbering");
  });
});

describe("alignmentWords", () => {
  it("warns where moving the analysis by a measure fits the notes as well", () => {
    expect(alignmentWords({ fit: 0.4, shifted: 0.4 })).toContain(
      "left out of the totals",
    );
  });

  it("gives no warning where the analysis fits best where it is", () => {
    expect(alignmentWords({ fit: 0.8, shifted: 0.5 })).not.toContain("**");
  });
});
