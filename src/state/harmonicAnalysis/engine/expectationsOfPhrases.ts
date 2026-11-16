/**
 * The expectations phrases raise. A phrase under way expects the cadence that both books make part of what a phrase is,
 * and a phrase that ends with a half cadence or an imperfect authentic cadence expects the phrase after it to end more strongly.
 */
import type { Expectation } from "#state/harmonicAnalysis/engine/expectation.ts";
import {
  allOfKind,
  answerBy,
  expectationOfReading,
} from "#state/harmonicAnalysis/engine/expectationOfReading.ts";
import {
  type Hypotheses,
  liveOfKind,
  type Raiser,
} from "#state/harmonicAnalysis/engine/expectationRaising.ts";
import type { PhraseHypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { phraseConditions } from "#state/harmonicAnalysis/engine/phraseHypotheses.ts";
import {
  cadencesOf,
  endingOf,
} from "#state/harmonicAnalysis/engine/phrasePairHypotheses.ts";
import {
  phrase,
  phraseBegun,
} from "#state/harmonicAnalysis/patterns/cadence.ts";
import { unstableEndingAnsweredByStronger } from "#state/harmonicAnalysis/patterns/phraseRules.ts";

export const phraseExpectations: Raiser = (_heard, hypotheses) => [
  ...cadenceExpectations(hypotheses),
  ...strongerCadenceExpectations(hypotheses),
];

/**
 * A phrase under way, while it is not closed, expects a cadence: each phrase from the same start heard to its cadence meets it, at its goal.
 * It is raised while the phrase under way is unlikely too, since a phrase heard to its cadence soon outranks it.
 */
function cadenceExpectations(hypotheses: Hypotheses): readonly Expectation[] {
  const ended = phrasesOf(hypotheses);
  return allOfKind(hypotheses, "Phrase").flatMap((underWay) =>
    underWay.pattern === phraseBegun && underWay.status !== "Closed"
      ? [
          expectationOfReading(
            underWay,
            {
              kind: "Definition",
              pattern: phrase,
              condition: phraseConditions.cadence,
            },
            "a cadence",
            ended
              .filter((each) => each.start === underWay.start)
              .map((each) => answerBy("Met", each, each.goal)),
          ),
        ]
      : [],
  );
}

/**
 * For each half or imperfect authentic cadence that ends a phrase, taking that cadence for granted, the expectation of a stronger one:
 * the phrase that follows meets it if it ends with a perfect authentic cadence, and goes against it otherwise.
 */
function strongerCadenceExpectations(
  hypotheses: Hypotheses,
): readonly Expectation[] {
  const ended = phrasesOf(hypotheses);
  const rule = unstableEndingAnsweredByStronger;
  return ended.flatMap((first) => {
    const answers = ended
      .filter((each) => first.end !== undefined && each.start === first.end)
      .map((second) =>
        answerBy(
          cadencesOf(hypotheses, second).some(
            (each) => endingOf(each) === "PerfectAuthentic",
          )
            ? "Met"
            : "GoneAgainst",
          second,
          second.goal,
        ),
      );
    return cadencesOf(hypotheses, first)
      .filter((each) => ["Half", "ImperfectAuthentic"].includes(endingOf(each)))
      .map((cadence) => ({
        ...expectationOfReading(
          first,
          { kind: "Tendency", rule },
          "a stronger cadence",
          answers,
        ),
        id: `${rule.id}:${first.id}:${cadence.id}`,
        presumes: [cadence.id],
        from: first.goal,
      }));
  });
}

/** The live phrases heard to their cadences. */
function phrasesOf(hypotheses: Hypotheses): readonly PhraseHypothesis[] {
  return liveOfKind(hypotheses, "Phrase").filter(
    (each) => each.pattern === phrase,
  );
}
