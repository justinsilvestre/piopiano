import { describe, expect, it } from "vitest";
import {
  chordForTest,
  keyForTest,
} from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import type {
  EmbellishingChordHypothesis,
  Hypothesis,
  TonicizationHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { cadentialSixFour } from "#state/harmonicAnalysis/patterns/embellishingChord.ts";
import { tonicization } from "#state/harmonicAnalysis/patterns/numeral.ts";
import { patternStandingOf } from "./idea-pattern";
import { placeLabels } from "./place-labels";
import { readRomanText } from "./read-roman-text";

const C_MAJOR = { tonic: { letter: "C", alter: 0 }, mode: "Major" } as const;

const SPANS = new Map([
  [1, { start: 0, length: 1 }],
  [2, { start: 1, length: 1 }],
]);

/** The second label of the text, placed in two measures of one whole note each. */
const labelOf = (text: string) => {
  const label = placeLabels(readRomanText(text), SPANS)[1];
  if (label === undefined) throw new Error("no second label");
  return label;
};

function sixFour(
  overrides: Partial<EmbellishingChordHypothesis> = {},
): EmbellishingChordHypothesis {
  return {
    ...keyForTest("c64", [1, 3]),
    kind: "EmbellishingChord",
    layer: "Function",
    pattern: cadentialSixFour,
    role: "Cadential",
    key: C_MAJOR,
    ...overrides,
  };
}

function tonicized(
  overrides: Partial<TonicizationHypothesis> = {},
): TonicizationHypothesis {
  return {
    ...keyForTest("t", [1, 3]),
    kind: "Tonicization",
    pattern: tonicization,
    key: C_MAJOR,
    degree: 5,
    ...overrides,
  };
}

const readingOf = (
  hypotheses: readonly Hypothesis[],
  likelihoods: Readonly<Record<string, number>> = {},
) => ({
  hypotheses: new Map(hypotheses.map((each) => [each.id, each])),
  likelihoods: new Map(Object.entries(likelihoods)),
  rankings: {},
});

const CADENTIAL = "m1 C: IV\nm2 Cad64 b3 V";
const APPLIED = "m1 C: I\nm2 V7/V b3 V";

describe("patternStandingOf", () => {
  describe("at a cadential six-four", () => {
    it("finds the engine's cadential six-four, taken by the likeliest way of hearing, preferred", () => {
      expect(
        patternStandingOf(
          "CadentialSixFour",
          labelOf(CADENTIAL),
          readingOf([sixFour()]),
          1,
        ),
      ).toBe("Preferred");
    });

    it("finds one resting on a chord the likeliest way does not take offered", () => {
      expect(
        patternStandingOf(
          "CadentialSixFour",
          labelOf(CADENTIAL),
          readingOf([chordForTest("c", [1, 3]), sixFour({ restsOn: ["c"] })]),
          1,
        ),
      ).toBe("Offered");
    });

    it("finds one in another key never offered", () => {
      expect(
        patternStandingOf(
          "CadentialSixFour",
          labelOf(CADENTIAL),
          readingOf([
            sixFour({
              key: { tonic: { letter: "G", alter: 0 }, mode: "Major" },
            }),
          ]),
          1,
        ),
      ).toBe("NeverOffered");
    });

    it("finds a passing six-four no cadential six-four", () => {
      expect(
        patternStandingOf(
          "CadentialSixFour",
          labelOf(CADENTIAL),
          readingOf([sixFour({ role: "Passing" })]),
          1,
        ),
      ).toBe("NeverOffered");
    });

    it("finds one that is closed set aside", () => {
      expect(
        patternStandingOf(
          "CadentialSixFour",
          labelOf(CADENTIAL),
          readingOf([sixFour({ status: "Closed" })]),
          1,
        ),
      ).toBe("SetAside");
    });

    it("finds one whose span does not include the moment never offered", () => {
      expect(
        patternStandingOf(
          "CadentialSixFour",
          labelOf(CADENTIAL),
          readingOf([sixFour({ start: 2 })]),
          1,
        ),
      ).toBe("NeverOffered");
    });
  });

  describe("at an applied chord", () => {
    it("finds the tonicization of the chord it applies to preferred", () => {
      expect(
        patternStandingOf(
          "Applied",
          labelOf(APPLIED),
          readingOf([tonicized()]),
          1,
        ),
      ).toBe("Preferred");
    });

    it("finds one dropped while open set aside where it was followed", () => {
      expect(
        patternStandingOf(
          "Applied",
          labelOf(APPLIED),
          {
            ...readingOf([tonicized({ status: "Unlikely", end: undefined })]),
            hasReached: (_, event) => event <= 1,
          },
          1,
        ),
      ).toBe("SetAside");
    });

    it("finds one dropped while open never offered after it was last followed", () => {
      expect(
        patternStandingOf(
          "Applied",
          labelOf(APPLIED),
          {
            ...readingOf([tonicized({ status: "Unlikely", end: undefined })]),
            hasReached: (_, event) => event < 1,
          },
          1,
        ),
      ).toBe("NeverOffered");
    });

    it("finds a tonicization of another degree never offered", () => {
      expect(
        patternStandingOf(
          "Applied",
          labelOf(APPLIED),
          readingOf([tonicized({ degree: 2 })]),
          1,
        ),
      ).toBe("NeverOffered");
    });

    it("reads the degree of a chain of applied chords from the chord at its end", () => {
      expect(
        patternStandingOf(
          "Applied",
          labelOf("m1 C: I\nm2 V7/V/V b3 V/V"),
          readingOf([tonicized({ degree: 2 })]),
          1,
        ),
      ).toBe("Preferred");
    });
  });

  describe("at a label whose figure is written with a slash", () => {
    it("reads the chord applied to after the figure", () => {
      expect(
        patternStandingOf(
          "Applied",
          labelOf("m1 C: I\nm2 V4/3/IV b3 IV"),
          readingOf([tonicized({ degree: 4 })]),
          1,
        ),
      ).toBe("Preferred");
    });

    it("gives an inverted dominant no standing as an applied chord", () => {
      expect(
        patternStandingOf(
          "Applied",
          labelOf("m1 C: I\nm2 V4/3 b3 I6"),
          readingOf([tonicized()]),
          1,
        ),
      ).toBeUndefined();
    });
  });

  it("names no standing for an idea the engine has no pattern of its own for", () => {
    expect(
      patternStandingOf(
        "Neapolitan",
        labelOf("m1 C: I\nm2 N6 b3 V"),
        readingOf([]),
        1,
      ),
    ).toBeUndefined();
  });
});
