import { describe, expect, it } from "vitest";
import { keyForTest } from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import type {
  Hypothesis,
  PhraseHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  phrase,
  phraseBegun,
} from "#state/harmonicAnalysis/patterns/cadence.ts";
import {
  falsePhrasesOf,
  isGoalNamed,
  phraseStandingOf,
} from "./phrase-standing";

/** Events a quarter note apart, in measures of a whole note. */
const ONSETS = Array.from({ length: 33 }, (_, index) => index / 4);
const LOOK = { onsets: ONSETS, beatAt: () => 0.25 };

function phraseFrom(
  start: number,
  goal: number,
  overrides: Partial<PhraseHypothesis> = {},
): PhraseHypothesis {
  return {
    ...keyForTest(`phrase:${start}:${goal}`, [start, goal + 4]),
    kind: "Phrase",
    layer: "Phrase",
    pattern: phrase,
    cadenceIds: ["cadence"],
    goal,
    ...overrides,
  };
}

const readingOf = (
  hypotheses: readonly Hypothesis[],
  likelihoods: Readonly<Record<string, number>> = {},
) => ({
  hypotheses: new Map(hypotheses.map((each) => [each.id, each])),
  likelihoods: new Map(Object.entries(likelihoods)),
});

/** A phrase of four measures, from the first downbeat to the downbeat of measure 4. */
const FOUR_MEASURES = { start: 0, end: 3 };

describe("phraseStandingOf", () => {
  it("finds a phrase with the same start and goal named", () => {
    expect(
      phraseStandingOf(FOUR_MEASURES, readingOf([phraseFrom(0, 12)]), LOOK, 2),
    ).toBe("Named");
  });

  it("finds it most likely where its likelihood is the greatest", () => {
    expect(
      phraseStandingOf(
        FOUR_MEASURES,
        readingOf([phraseFrom(0, 12)], { "phrase:0:12": 1 }),
        LOOK,
        2,
      ),
    ).toBe("MostLikely");
  });

  it("allows a beat's difference at either end", () => {
    expect(
      phraseStandingOf(FOUR_MEASURES, readingOf([phraseFrom(1, 13)]), LOOK, 2),
    ).toBe("Named");
  });

  it("finds a live phrase that shares only its goal as other bounds", () => {
    expect(
      phraseStandingOf(FOUR_MEASURES, readingOf([phraseFrom(4, 12)]), LOOK, 2),
    ).toBe("OtherBounds");
  });

  it("finds a live phrase that shares only its start as other bounds", () => {
    expect(
      phraseStandingOf(FOUR_MEASURES, readingOf([phraseFrom(0, 20)]), LOOK, 2),
    ).toBe("OtherBounds");
  });

  it("finds a matching phrase that is unlikely set aside", () => {
    expect(
      phraseStandingOf(
        FOUR_MEASURES,
        readingOf([phraseFrom(0, 12, { status: "Unlikely" })]),
        LOOK,
        2,
      ),
    ).toBe("SetAside");
  });

  it("does not count a phrase under way as named", () => {
    expect(
      phraseStandingOf(
        FOUR_MEASURES,
        readingOf([phraseFrom(0, 12, { pattern: phraseBegun })]),
        LOOK,
        2,
      ),
    ).toBe("NeverNamed");
  });

  it("matches a phrase without a start of its own by its goal alone", () => {
    expect(
      phraseStandingOf(
        { start: undefined, end: 3 },
        readingOf([phraseFrom(4, 12)]),
        LOOK,
        2,
      ),
    ).toBe("Named");
  });
});

describe("isGoalNamed", () => {
  it("finds the goal named by a live phrase that begins elsewhere", () => {
    expect(
      isGoalNamed(FOUR_MEASURES, readingOf([phraseFrom(4, 12)]), LOOK, 2),
    ).toBe(true);
  });

  it("finds no goal named where a live phrase ends elsewhere", () => {
    expect(
      isGoalNamed(FOUR_MEASURES, readingOf([phraseFrom(0, 20)]), LOOK, 2),
    ).toBe(false);
  });
});

describe("falsePhrasesOf", () => {
  it("counts the live phrases whose goal no expert's phrase ends near", () => {
    expect(
      falsePhrasesOf(
        [FOUR_MEASURES],
        readingOf([phraseFrom(0, 12), phraseFrom(12, 28)]),
        LOOK,
        2,
      ),
    ).toEqual([7]);
  });
});
