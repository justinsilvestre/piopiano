import type { Observations } from "#state/harmonicAnalysis/engine/observations/observations.ts";

/** The id of the first note of the note's melodic line, which names the line. */
export function lineOf(observations: Observations, id: number): number {
  const known = rootsByObservations.get(observations) ?? new Map();
  rootsByObservations.set(observations, known);
  const found = known.get(id);
  if (found !== undefined) return found;
  const before = observations.previousInLine.get(id);
  const root = before === undefined ? id : lineOf(observations, before);
  known.set(id, root);
  return root;
}

const rootsByObservations = new WeakMap<Observations, Map<number, number>>();
