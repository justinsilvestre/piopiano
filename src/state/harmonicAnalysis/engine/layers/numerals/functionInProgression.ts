/**
 * The harmonic function a Roman numeral has where progressions are heard.
 * A tonic six-four heard as cadential embellishes the V after it, so it is dominant in function, as both books say
 * (Kostka, Payne & Almén, p. 135; Burstein & Straus, pp. 224 and 235); a tonic six-four heard otherwise has no function.
 */

import {
  type EmbellishingChordHypothesis,
  type Hypothesis,
  isLive,
  type NumeralHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  cadentialSixFourId,
  sixFourReadingIds,
} from "#state/harmonicAnalysis/engine/layers/numerals/cadentialSixFourHypotheses.ts";
import { changedVersions } from "#state/harmonicAnalysis/engine/rebuilding.ts";
import type { Changes } from "#state/harmonicAnalysis/engine/revision.ts";
import type { HarmonicFunction } from "#state/harmonicAnalysis/patterns/harmonicFunction.ts";

/** The numeral's own function, or dominant for a tonic six-four that a live reading hears as cadential. */
export function functionInProgression(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  numeral: NumeralHypothesis,
): HarmonicFunction | undefined {
  if (numeral.harmonicFunction !== undefined) return numeral.harmonicFunction;
  const cadential = hypotheses.get(
    cadentialSixFourId(numeral.start, numeral.key),
  );
  return cadential !== undefined &&
    isLive(cadential) &&
    cadential.restsOn.includes(numeral.id)
    ? "Dominant"
    : undefined;
}

/**
 * The live numerals of those given that have a function where progressions are heard, each holding that function.
 * A tonic six-four heard as cadential holds the dominant function it has there.
 */
export function withFunctions(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  numerals: readonly NumeralHypothesis[],
): readonly NumeralHypothesis[] {
  return numerals.flatMap((each) => {
    if (!isLive(each)) return [];
    const harmonicFunction = functionInProgression(hypotheses, each);
    return harmonicFunction === undefined
      ? []
      : [{ ...each, harmonicFunction }];
  });
}

/** The tonic six-fours whose cadential readings changed, since that changes the function they have in a progression. */
export function changedSixFours(
  changes: Changes,
  hypotheses: ReadonlyMap<string, Hypothesis>,
): readonly NumeralHypothesis[] {
  return changedVersions(
    changes,
    hypotheses,
    (each): each is EmbellishingChordHypothesis =>
      each.kind === "EmbellishingChord" && each.role === "Cadential",
  ).flatMap((each) =>
    sixFourReadingIds(hypotheses, each).flatMap((id) => {
      const numeral = hypotheses.get(id);
      return numeral?.kind === "Numeral" ? [numeral] : [];
    }),
  );
}
