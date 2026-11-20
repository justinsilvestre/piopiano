/** Phrase hypotheses and readings made by hand, for the tests of the phrase measures. */
import { keyForTest } from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import type {
  CadencedGroupHypothesis,
  Hypothesis,
  PhraseHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  cadencedGroup,
  phrase,
} from "#state/harmonicAnalysis/patterns/cadence.ts";

/** A phrase that has reached its cadence, from the event it begins at to its goal, ending four events after the goal. */
export function phraseForTest(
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

/** A cadenced group from the start event to its goal, ending with one cadence, with the fields given overriding these. */
export function cadencedGroupForTest(
  start: number,
  goal: number,
  overrides: Partial<CadencedGroupHypothesis> = {},
): CadencedGroupHypothesis {
  return {
    ...keyForTest(`cadenced-group:${start}:${goal}`, [start, goal + 4]),
    kind: "CadencedGroup",
    layer: "Phrase",
    pattern: cadencedGroup,
    cadenceIds: ["cadence"],
    goal,
    ...overrides,
  };
}

/** A reading of the hypotheses, with the likelihoods given by id. */
export const readingForTest = (
  hypotheses: readonly Hypothesis[],
  likelihoods: Readonly<Record<string, number>> = {},
) => ({
  hypotheses: new Map(hypotheses.map((each) => [each.id, each])),
  likelihoods: new Map(Object.entries(likelihoods)),
});
