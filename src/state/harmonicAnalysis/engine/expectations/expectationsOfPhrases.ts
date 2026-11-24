/**
 * The expectations phrases raise. A phrase under way expects the cadence that both books make part of what a phrase is,
 * and a phrase that ends with a half cadence or an imperfect authentic cadence expects the phrase after it to end more strongly.
 */

import { startingAtFinder } from "#state/harmonicAnalysis/engine/collections/placeLookup.ts";
import type { Expectation } from "#state/harmonicAnalysis/engine/expectations/expectation.ts";
import {
  allOfKind,
  answerBy,
  expectationOfReading,
} from "#state/harmonicAnalysis/engine/expectations/expectationOfReading.ts";
import {
  type Hypotheses,
  liveOfKind,
  type Raiser,
} from "#state/harmonicAnalysis/engine/expectations/expectationRaising.ts";
import {
  phrasesStartingAt,
  type RaiserBySource,
  raiserOf,
  raisingOf,
} from "#state/harmonicAnalysis/engine/expectations/expectationSources.ts";
import type { PhraseHypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { phraseConditions } from "#state/harmonicAnalysis/engine/layers/phrases/phraseHypotheses.ts";
import {
  cadencesOf,
  endingOf,
} from "#state/harmonicAnalysis/engine/layers/phrases/phrasePairHypotheses.ts";
import type { Heard } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import {
  phrase,
  phraseBegun,
} from "#state/harmonicAnalysis/patterns/cadence.ts";
import { unstableEndingAnsweredByStronger } from "#state/harmonicAnalysis/patterns/phraseRules.ts";

export const phraseRaisers: readonly RaiserBySource[] = [
  (heard, hypotheses) => {
    const startingAt = lazyPhrasesStartingAt(heard, hypotheses);
    return raisingOf({
      sources: allOfKind(hypotheses, "Phrase").filter(
        (each) => each.pattern === phraseBegun && each.status !== "Closed",
      ),
      raise: (underWay) => [cadenceExpectation(startingAt, underWay)],
      readsOf: (underWay) => [phrasesStartingAt(underWay.start)],
    });
  },
  (heard, hypotheses) => {
    const startingAt = lazyPhrasesStartingAt(heard, hypotheses);
    return raisingOf({
      sources: phrasesOf(hypotheses),
      raise: (first) =>
        strongerCadenceExpectations(hypotheses, startingAt, first),
      readsOf: (first) => [
        ...first.cadenceIds,
        ...(first.end === undefined
          ? []
          : [
              phrasesStartingAt(first.end),
              ...startingAt(first.end).flatMap((second) => second.cadenceIds),
            ]),
      ],
    });
  },
];

export const phraseExpectations: Raiser = raiserOf(phraseRaisers);

type StartingAt = (event: number) => readonly PhraseHypothesis[];

/**
 * A phrase under way, while it is not closed, expects a cadence: each phrase from the same start heard to its cadence meets it, at its goal.
 * It is raised while the phrase under way is unlikely too, since a phrase heard to its cadence soon outranks it.
 */
function cadenceExpectation(
  startingAt: StartingAt,
  underWay: PhraseHypothesis,
): Expectation {
  return expectationOfReading(
    underWay,
    {
      kind: "Definition",
      pattern: phrase,
      condition: phraseConditions.cadence,
    },
    "a cadence",
    startingAt(underWay.start).map((each) => answerBy("Met", each, each.goal)),
  );
}

/**
 * For each half or imperfect authentic cadence that ends the phrase, taking that cadence for granted, the expectation of a stronger one:
 * the phrase that follows meets it if it ends with a perfect authentic cadence, and goes against it otherwise.
 */
function strongerCadenceExpectations(
  hypotheses: Hypotheses,
  startingAt: StartingAt,
  first: PhraseHypothesis,
): readonly Expectation[] {
  const rule = unstableEndingAnsweredByStronger;
  const answers = (first.end === undefined ? [] : startingAt(first.end)).map(
    (second) =>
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
}

const lookupsByHypotheses = new WeakMap<
  Hypotheses,
  Readonly<{ heard: Heard; startingAt: StartingAt }>
>();

/**
 * Finds the live phrases heard to their cadences that begin at an event, grouping the phrases only once something is looked up.
 * Both ways phrases raise expectations at an event share the lookup.
 */
function lazyPhrasesStartingAt(
  heard: Heard,
  hypotheses: Hypotheses,
): StartingAt {
  const known = lookupsByHypotheses.get(hypotheses);
  if (known?.heard === heard) return known.startingAt;
  let found: StartingAt | undefined;
  const startingAt: StartingAt = (event) => {
    found ??= phrasesStartingAtFinder(hypotheses);
    return found(event);
  };
  lookupsByHypotheses.set(hypotheses, { heard, startingAt });
  return startingAt;
}

/** Finds the live phrases heard to their cadences, settled or not, that begin at an event. */
function phrasesStartingAtFinder(
  hypotheses: Hypotheses,
): (event: number) => readonly PhraseHypothesis[] {
  const startingAt = startingAtFinder(hypotheses, "Phrase");
  return (event) => startingAt(event).filter((each) => each.pattern === phrase);
}

/** The live phrases heard to their cadences. */
function phrasesOf(hypotheses: Hypotheses): readonly PhraseHypothesis[] {
  return liveOfKind(hypotheses, "Phrase").filter(
    (each) => each.pattern === phrase,
  );
}
