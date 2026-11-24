/**
 * The expectations phrases and keys raise of what follows them (see `expectationsOfPhrases.ts` for the phrases').
 * A key taken up after the start expects an authentic cadence that confirms it, and a return to the key the passage began in.
 */
import type { Expectation } from "#state/harmonicAnalysis/engine/expectations/expectation.ts";
import {
  answerBy,
  expectationOfReading,
} from "#state/harmonicAnalysis/engine/expectations/expectationOfReading.ts";
import {
  type Hypotheses,
  liveOfKind,
  type Raiser,
} from "#state/harmonicAnalysis/engine/expectations/expectationRaising.ts";
import {
  type RaiserBySource,
  raiserOf,
  raisingOf,
} from "#state/harmonicAnalysis/engine/expectations/expectationSources.ts";
import { phraseRaisers } from "#state/harmonicAnalysis/engine/expectations/expectationsOfPhrases.ts";
import {
  isLive,
  type KeyHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { everyOfKind } from "#state/harmonicAnalysis/engine/revision.ts";
import {
  newKeyConfirmedByCadence,
  returnToMainKey,
} from "#state/harmonicAnalysis/patterns/functionRules.ts";
import { keyId, keyName } from "#state/harmonicAnalysis/patterns/key.ts";

export const phraseAndKeyRaisers: readonly RaiserBySource[] = [
  ...phraseRaisers,
  (_heard, hypotheses) =>
    raisingOf({
      sources: liveOfKind(hypotheses, "Key"),
      raise: (key) =>
        key.start > 0
          ? [
              confirmationExpectation(hypotheses, key),
              ...returnExpectations(hypotheses, key),
            ]
          : [],
      readsOf: () => undefined,
    }),
];

export const phraseAndKeyExpectations: Raiser = raiserOf(phraseAndKeyRaisers);

/** The key expects a cadence in it, met at the goal of the phrase whose cadence confirms it, by that phrase. */
function confirmationExpectation(
  hypotheses: Hypotheses,
  key: KeyHypothesis,
): Expectation {
  const confirming = hypotheses.get(key.confirmedBy ?? "");
  return expectationOfReading(
    key,
    { kind: "Tendency", rule: newKeyConfirmedByCadence },
    `a cadence in ${keyName(key.key)}`,
    confirming?.kind === "Phrase"
      ? [answerBy("Met", confirming, confirming.goal)]
      : [],
  );
}

/**
 * For each key the passage may have begun in other than this one, taking that key for granted, the expectation of a return to it:
 * met by a later key in it, beginning after this one began. Keys that have settled count as well. Nothing goes against it, since the return may come at any later point.
 * A later key in another key takes the expectation over, raising its own, since a first change of key is normally followed by changes to other keys
 * before the return (Burstein & Straus, p. 387).
 */
function returnExpectations(
  hypotheses: Hypotheses,
  key: KeyHypothesis,
): readonly Expectation[] {
  const rule = returnToMainKey;
  const keys = everyOfKind(hypotheses, "Key").filter(isLive);
  return keys
    .filter((home) => home.start === 0 && keyId(home.key) !== keyId(key.key))
    .map((home) => ({
      ...expectationOfReading(
        key,
        { kind: "Tendency", rule },
        `a return to ${keyName(home.key)}`,
        keys
          .filter((each) => each.start > key.start)
          .map((each) =>
            answerBy(
              keyId(each.key) === keyId(home.key) ? "Met" : "Released",
              each,
              each.start,
            ),
          )
          .sort((one, other) => one.at - other.at),
      ),
      id: `${rule.id}:${key.id}:${home.id}`,
      presumes: [home.id],
    }));
}
