import { describe, expect, it } from "vitest";
import type { Hypothesis } from "#state/harmonicAnalysis/analysis.ts";
import { phraseBegun } from "#state/harmonicAnalysis/patterns/cadence.ts";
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

describe("phraseFormNamed, for a phrase still under way", () => {
  const begun: Hypothesis = {
    id: "phrase-begun:36",
    layer: "Phrase",
    label: "Phrase",
    claim: "A phrase begins here and has not reached its cadence yet.",
    pattern: phraseBegun,
  };

  it("says at the end of the music that the music ends before a cadence closes it", () => {
    expect(phraseFormNamed(begun, true).claim).toBe(
      "A phrase begins here and goes on to the end of the music. No cadence was heard to close it.",
    );
  });

  it("names its pattern as ending with the music at the end of the music", () => {
    expect(phraseFormNamed(begun, true).pattern?.name).toBe(
      "Phrase ending with the music",
    );
  });

  it("gives it back as it is before the end", () => {
    expect(phraseFormNamed(begun, false)).toBe(begun);
  });
});
