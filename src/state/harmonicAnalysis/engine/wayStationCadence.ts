/**
 * An imperfect authentic cadence that a unit runs on through to the perfect authentic cadence it defers.
 * Caplin calls it a way station: where a perfect authentic cadence is expected, an imperfect one comes instead,
 * and the theme goes on, often backing up to an earlier point but seldom to its very beginning, until it reaches the perfect one.
 * Were the unit to begin again, the imperfect cadence would instead be heard as independent, ending an antecedent (Caplin, Cadence, pp. 93–94).
 * The imperfect kinds are those of Kostka, Payne & Almén: with the melody off the tonic, V or I inverted, or vii° for V (pp. 146–147).
 */
import { equals } from "#core/equals.ts";
import type { CadenceHypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { perfectAuthenticCadence } from "#state/harmonicAnalysis/patterns/cadence.ts";

/**
 * Whether a unit ending with the cadences runs on through the inner cadence as a way station:
 * the inner one is an imperfect authentic cadence, one of the cadences at the goal is a perfect authentic cadence in the same key,
 * and the unit does not begin again as it began right after the inner one, as the given check says.
 */
export function isWayStation(
  inner: CadenceHypothesis,
  ending: readonly CadenceHypothesis[],
  isBegunAgainAfter: (inner: CadenceHypothesis) => boolean,
): boolean {
  return (
    isImperfectAuthentic(inner) &&
    ending.some(
      (each) =>
        each.pattern === perfectAuthenticCadence && equals(each.key, inner.key),
    ) &&
    !isBegunAgainAfter(inner)
  );
}

function isImperfectAuthentic(cadence: CadenceHypothesis): boolean {
  return (
    cadence.cadence === "Authentic" &&
    cadence.pattern !== perfectAuthenticCadence
  );
}
