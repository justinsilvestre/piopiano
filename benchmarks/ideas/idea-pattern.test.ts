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
import { placeLabels } from "../references/place-labels";
import { readRomanText } from "../references/read-roman-text";
import { patternStandingOf } from "./idea-pattern";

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

/** The label's first event alone, and the label's span of events. */
const AT_FIRST = { first: 1, last: 1 };
const OVER_LABEL = { first: 1, last: 2 };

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
          AT_FIRST,
        ),
      ).toBe("Preferred");
    });

    it("finds one resting on a chord the likeliest way does not take offered", () => {
      expect(
        patternStandingOf(
          "CadentialSixFour",
          labelOf(CADENTIAL),
          readingOf([chordForTest("c", [1, 3]), sixFour({ restsOn: ["c"] })]),
          AT_FIRST,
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
          AT_FIRST,
        ),
      ).toBe("NeverOffered");
    });

    it("finds a passing six-four no cadential six-four", () => {
      expect(
        patternStandingOf(
          "CadentialSixFour",
          labelOf(CADENTIAL),
          readingOf([sixFour({ role: "Passing" })]),
          AT_FIRST,
        ),
      ).toBe("NeverOffered");
    });

    it("finds one that is closed set aside", () => {
      expect(
        patternStandingOf(
          "CadentialSixFour",
          labelOf(CADENTIAL),
          readingOf([sixFour({ status: "Closed" })]),
          AT_FIRST,
        ),
      ).toBe("SetAside");
    });

    it("finds one whose span does not include the moment never offered", () => {
      expect(
        patternStandingOf(
          "CadentialSixFour",
          labelOf(CADENTIAL),
          readingOf([sixFour({ start: 3 })]),
          OVER_LABEL,
        ),
      ).toBe("NeverOffered");
    });

    it("finds one that begins after the label's first event, within the label, preferred", () => {
      expect(
        patternStandingOf(
          "CadentialSixFour",
          labelOf(CADENTIAL),
          readingOf([sixFour({ start: 2 })]),
          OVER_LABEL,
        ),
      ).toBe("Preferred");
    });

    it("finds one live within the label preferred over one closed at its first event", () => {
      expect(
        patternStandingOf(
          "CadentialSixFour",
          labelOf(CADENTIAL),
          readingOf([
            sixFour({ id: "closed", status: "Closed", end: 1 }),
            sixFour({ start: 2 }),
          ]),
          OVER_LABEL,
        ),
      ).toBe("Preferred");
    });
  });

  describe("at an applied chord", () => {
    it("finds the tonicization of the chord it applies to preferred", () => {
      expect(
        patternStandingOf(
          "Applied",
          labelOf(APPLIED),
          readingOf([tonicized()]),
          AT_FIRST,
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
          AT_FIRST,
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
          AT_FIRST,
        ),
      ).toBe("NeverOffered");
    });

    it("finds a tonicization of another degree never offered", () => {
      expect(
        patternStandingOf(
          "Applied",
          labelOf(APPLIED),
          readingOf([tonicized({ degree: 2 })]),
          AT_FIRST,
        ),
      ).toBe("NeverOffered");
    });

    it("reads the degree of a chain of applied chords from the chord at its end", () => {
      expect(
        patternStandingOf(
          "Applied",
          labelOf("m1 C: I\nm2 V7/V/V b3 V/V"),
          readingOf([tonicized({ degree: 2 })]),
          AT_FIRST,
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
          AT_FIRST,
        ),
      ).toBe("Preferred");
    });

    it("gives an inverted dominant no standing as an applied chord", () => {
      expect(
        patternStandingOf(
          "Applied",
          labelOf("m1 C: I\nm2 V4/3 b3 I6"),
          readingOf([tonicized()]),
          AT_FIRST,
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
        AT_FIRST,
      ),
    ).toBeUndefined();
  });
});
