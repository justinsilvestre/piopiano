/**
 * The expectation a progression raises while it has not yet heard all its functions, such as tonic–subdominant–dominant–tonic after its subdominant.
 * Its definition requires the rest, so it waits for them as the progression is heard to its end or broken off.
 */

import type {
  Answer,
  Expectation,
  Ground,
} from "#state/harmonicAnalysis/engine/expectations/expectation.ts";
import {
  allOfKind,
  answerBy,
  expectationOfReading,
} from "#state/harmonicAnalysis/engine/expectations/expectationOfReading.ts";
import {
  chordsAfter,
  type Hypotheses,
  type Raiser,
} from "#state/harmonicAnalysis/engine/expectations/expectationRaising.ts";
import {
  chordsAfterReads,
  type RaiserBySource,
  raiserOf,
  raisingOf,
} from "#state/harmonicAnalysis/engine/expectations/expectationSources.ts";
import type {
  NumeralHypothesis,
  ProgressionHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { cadentialSixFourId } from "#state/harmonicAnalysis/engine/layers/numerals/cadentialSixFourHypotheses.ts";
import { functionInProgression } from "#state/harmonicAnalysis/engine/layers/numerals/functionInProgression.ts";
import {
  entryOfShape,
  progressionConditions,
} from "#state/harmonicAnalysis/patterns/progression.ts";

/**
 * A progression that has not yet heard all its functions expects the rest, as its definition requires.
 * It is met where the chord of its last function begins, and gone against by the chords that broke it off.
 */
export const progressionUnderWayRaisers: readonly RaiserBySource[] = [
  (_heard, hypotheses) =>
    raisingOf({
      sources: allOfKind(hypotheses, "Progression").filter(
        (each) => each.status !== "Unlikely",
      ),
      raise: (progression) => [expectationOf(hypotheses, progression)],
      readsOf: (progression) => progressionReads(hypotheses, progression),
    }),
];

export const progressionUnderWayExpectations: Raiser = raiserOf(
  progressionUnderWayRaisers,
);

/** The expectation the progression raises of the functions it has yet to hear. */
function expectationOf(
  hypotheses: Hypotheses,
  progression: ProgressionHypothesis,
): Expectation {
  const { functions, symbol } = entryOfShape(progression.shape);
  const ground: Ground = {
    kind: "Definition",
    pattern: progression.pattern,
    condition: progressionConditions.functions(
      functions.length,
      functions.length,
    ),
  };
  const label = `the rest of ${symbol}`;
  return expectationOfReading(progression, ground, label, [
    ...answersTo(hypotheses, progression, functions.length),
  ]);
}

/** What the progression's expectation reads: its numerals, the cadential readings of any six-fours among them, and the chords after its last. */
function progressionReads(
  hypotheses: Hypotheses,
  progression: ProgressionHypothesis,
): readonly string[] {
  const numerals = numeralsOf(hypotheses, progression);
  const last = numerals.at(-1);
  return [
    ...progression.restsOn,
    ...numerals.map((each) => cadentialSixFourId(each.start, each.key)),
    ...(last === undefined
      ? []
      : [last.chordId, ...chordsAfterReads(hypotheses.get(last.chordId))]),
  ];
}

function answersTo(
  hypotheses: Hypotheses,
  progression: ProgressionHypothesis,
  functionsInAll: number,
): readonly Answer[] {
  const numerals = numeralsOf(hypotheses, progression);
  const last = numerals.at(-1);
  if (last === undefined) return [];
  const functionOf = (each: NumeralHypothesis | undefined) =>
    each && functionInProgression(hypotheses, each);
  const steps = numerals.filter(
    (each, index) => functionOf(each) !== functionOf(numerals[index - 1]),
  );
  const arrival = steps.at(-1);
  if (steps.length === functionsInAll && arrival !== undefined)
    return [answerBy("Met", arrival, arrival.start)];
  const chord = hypotheses.get(last.chordId);
  if (progression.status !== "Closed" || chord?.kind !== "Chord") return [];
  return chordsAfter(hypotheses, chord).map((next) =>
    answerBy("GoneAgainst", next, next.start),
  );
}

function numeralsOf(
  hypotheses: Hypotheses,
  progression: ProgressionHypothesis,
): readonly NumeralHypothesis[] {
  return progression.restsOn.flatMap((id) => {
    const each = hypotheses.get(id);
    return each?.kind === "Numeral" ? [each] : [];
  });
}
