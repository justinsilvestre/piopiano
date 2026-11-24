/**
 * What finding phrases keeps from one event to the next, so that a phrase whose cadences have not changed is not worked out again,
 * and how the cadences inside a phrase are found without reading every cadence.
 */

import type {
  CadenceHypothesis,
  GroupingHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { isHeardAsGoal } from "#state/harmonicAnalysis/engine/layers/cadences/cadenceStanding.ts";
import type { Heard } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import type { Observations } from "#state/harmonicAnalysis/engine/observations/observations.ts";

/**
 * A phrase as it was last worked out, with what it was worked out from. A phrase is final once nothing heard later can change it,
 * so long as the cadences it was worked out from stay the same.
 */
type Kept = Readonly<{
  phrase: GroupingHypothesis;
  ending: readonly CadenceHypothesis[];
  inner: readonly CadenceHypothesis[];
  eventIndex: number;
}>;

const keptByPassage = new WeakMap<Observations, Map<string, Kept>>();

/**
 * The phrase with the given id, ending with the given cadences, as kept from an earlier event when it was final then
 * and its ending and inner cadences are the same, or else as the given function works it out.
 */
export function phraseKeptOr(
  heard: Heard,
  id: string,
  ending: readonly CadenceHypothesis[],
  inner: readonly CadenceHypothesis[],
  workedOut: () => Readonly<{ phrase: GroupingHypothesis; isFinal: boolean }>,
): GroupingHypothesis {
  const passage = keptByPassage.get(heard.observations) ?? new Map();
  keptByPassage.set(heard.observations, passage);
  const known = passage.get(id);
  if (
    known !== undefined &&
    known.eventIndex <= heard.eventIndex &&
    areSame(known.ending, ending) &&
    areSame(known.inner, inner)
  )
    return known.phrase;
  const { phrase, isFinal } = workedOut();
  if (isFinal)
    passage.set(id, {
      phrase,
      ending,
      inner,
      eventIndex: heard.eventIndex,
    });
  return phrase;
}

/**
 * The cadences heard as a phrase's goal, ended, whose goal begins after the event and that end before the other event, found by halving search
 * over the cadences ordered by where their goal begins.
 */
export function innerCadencesFinder(
  cadences: readonly CadenceHypothesis[],
): (after: number, before: number) => readonly CadenceHypothesis[] {
  const ended = cadences
    .filter((each) => isHeardAsGoal(each) && each.goalEnd !== undefined)
    .sort((one, other) => one.goalStart - other.goalStart);
  return (after, before) => {
    let low = 0;
    let high = ended.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if ((ended[middle] as CadenceHypothesis).goalStart <= after)
        low = middle + 1;
      else high = middle;
    }
    const found: CadenceHypothesis[] = [];
    for (let index = low; index < ended.length; index++) {
      const each = ended[index] as CadenceHypothesis;
      if (each.goalStart >= before) break;
      if ((each.goalEnd as number) < before) found.push(each);
    }
    return found;
  };
}

function areSame(
  one: readonly CadenceHypothesis[],
  other: readonly CadenceHypothesis[],
): boolean {
  return (
    one.length === other.length &&
    one.every((each, index) => each === other[index])
  );
}
