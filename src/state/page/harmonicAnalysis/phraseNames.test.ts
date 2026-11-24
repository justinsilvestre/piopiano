import { describe, expect, it } from "vitest";
import type { Hypothesis } from "#state/harmonicAnalysis/analysis.ts";
import {
  period,
  phraseGroup,
  phrasePairNotPeriod,
} from "#state/harmonicAnalysis/patterns/period.ts";
import {
  basicIdea,
  sentence,
} from "#state/harmonicAnalysis/patterns/sentence.ts";
import { phraseFormNamed } from "#state/page/harmonicAnalysis/phraseNames.ts";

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

  it("says in plain words what the form is, where the analysis's sentence only names it", () => {
    expect(phraseFormNamed(notPeriod).claim).toBe(
      "Two phrases heard together, but not as a question and its answer: the second does not end with a stronger cadence.",
    );
  });

  it("names the form with the textbook's words in its definition", () => {
    expect(phraseFormNamed(notPeriod).pattern?.definition).not.toContain(
      "phrase pair",
    );
  });

  it("says in plain words what a period is, though the textbook and the analysis name it alike", () => {
    const pair: Hypothesis = {
      id: "period",
      layer: "Phrase",
      label: period.name,
      claim: "Two phrases heard as a period.",
      pattern: period,
    };
    expect(phraseFormNamed(pair).claim).toBe(
      "Two phrases heard as a question and its answer: the second ends with a stronger cadence than the first.",
    );
  });

  it("counts the phrases of a larger form in words", () => {
    const group: Hypothesis = {
      id: "group",
      layer: "Phrase",
      label: phraseGroup.name,
      claim: "3 phrases heard together as a phrase group.",
      pattern: phraseGroup,
    };
    expect(phraseFormNamed(group).claim).toMatch(
      /^Three phrases heard together/,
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
