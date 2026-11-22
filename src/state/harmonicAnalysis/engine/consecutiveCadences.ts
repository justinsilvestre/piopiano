/**
 * Consecutive perfect authentic cadences: a cadential unit ending with a PAC, restated at once by another unit ending with a PAC in the same key
 * (Caplin, Cadence, pp. 44–46). Caplin hears the first as closing and the second, by default, as after the end, a codetta:
 * the first cadence already ends the process under way, so the second cannot be construed to end a prior beginning (pp. 38–39, 45).
 * A unit ending with the second PAC therefore holds the first as a cadence inside it, however typical a unit ending with the first would be.
 * Caplin gives the second cadence more weight where it is rhetorically stronger, as through an expanded cadential progression or a falling line to 1̂ (p. 46).
 * The engine does not read that difference, so this exception is left out.
 */
import type { CadenceHypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { measuresBetween } from "#state/harmonicAnalysis/engine/phraseLength.ts";
import { LONGEST_IDEA } from "#state/harmonicAnalysis/engine/postcadentialUnits.ts";
import type { Heard } from "#state/harmonicAnalysis/observations/heard.ts";
import { perfectAuthenticCadence } from "#state/harmonicAnalysis/patterns/cadence.ts";
import { keyId } from "#state/harmonicAnalysis/patterns/key.ts";

/** The shorter of the two typical lengths of a phrase, in measures (Burstein & Straus, p. 488). */
const SHORTER_TYPICAL = 4;

/**
 * Whether one of the cadences ending a unit from the given event restates the earlier cadence at once: both are perfect authentic cadences in the same key,
 * the earlier one ends a phrase of its own, at least as long as the shorter of the two typical phrase lengths from the unit's beginning,
 * and the restating unit, from where the earlier cadence's goal ends to the later goal, spans no more than a codetta may.
 * Caplin's restated units are a two-measure idea or a four-measure phrase (p. 44); taking the codetta's longest (glossary, p. 584) as the reach is a choice.
 */
export function isRestatedBy(
  heard: Heard,
  start: number,
  earlier: CadenceHypothesis,
  ending: readonly CadenceHypothesis[],
): boolean {
  if (
    earlier.pattern !== perfectAuthenticCadence ||
    earlier.goalEnd === undefined ||
    measuresBetween(heard, start, earlier.goalStart) < SHORTER_TYPICAL
  )
    return false;
  const from = earlier.goalEnd;
  return ending.some(
    (each) =>
      each.pattern === perfectAuthenticCadence &&
      keyId(each.key) === keyId(earlier.key) &&
      each.goalStart >= from &&
      measuresBetween(heard, from, each.goalStart) <= LONGEST_IDEA,
  );
}
