import { describe, expect, it } from "vitest";
import type { Hypothesis } from "#state/harmonicAnalysis/analysis.ts";
import { phrasePairNotPeriod } from "#state/harmonicAnalysis/patterns/period.ts";
import {
  basicIdea,
  sentence,
} from "#state/harmonicAnalysis/patterns/sentence.ts";
import { phraseFormNamed } from "#state/page/harmonicAnalysisPhraseNames.ts";

const notPeriod: Hypothesis = {
  id: "pair",
  layer: "Phrase",
  label: phrasePairNotPeriod.name,
  claim: "Two phrases heard as a phrase pair that is not a period.",
  pattern: phrasePairNotPeriod,
};

describe("phraseFormNamed", () => {
  it("labels a form with the textbook's name", () => {
    expect(phraseFormNamed(notPeriod).label).toBe("Phrase group");
  });

  it("names the form with the textbook's name in its sentence", () => {
    expect(phraseFormNamed(notPeriod).claim).toBe(
      "Two phrases heard as a phrase group.",
    );
  });

  it("names the form's pattern with the textbook's name", () => {
    expect(phraseFormNamed(notPeriod).pattern?.name).toBe("Phrase group");
  });

  it("keeps the article before a name that now begins with a vowel", () => {
    const idea: Hypothesis = {
      id: "idea",
      layer: "Phrase",
      label: basicIdea.name,
      claim: "The phrase begins with a basic idea.",
      pattern: basicIdea,
    };
    expect(phraseFormNamed(idea).claim).toBe(
      "The phrase begins with an initial idea.",
    );
  });

  it("gives back a form the textbook names as the analysis does", () => {
    const whole: Hypothesis = {
      ...notPeriod,
      label: "Sentence",
      pattern: sentence,
    };
    expect(phraseFormNamed(whole)).toBe(whole);
  });
});
