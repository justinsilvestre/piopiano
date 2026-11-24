/** How long a phrase is, in measures, and whether that is long enough to be heard as one. */
import { assumptions } from "#state/harmonicAnalysis/engine/assumptions.ts";
import type { Heard } from "#state/harmonicAnalysis/engine/observations/heard.ts";

/**
 * How many measures a phrase from one event to its goal at another spans, counting the measure its goal begins in.
 * The measures are counted as heard, not by their printed numbers, which skip an ending not played.
 */
export function measuresBetween(
  heard: Heard,
  start: number,
  goalStart: number,
): number {
  const first = heard.events[start];
  const goal = heard.events[goalStart];
  return first === undefined || goal === undefined
    ? 0
    : goal.heardMeasure - first.heardMeasure + 1;
}

/** Whether a phrase from one event to its goal at another spans at least the fewest measures the analysis assumes a phrase has. */
export function isLongEnoughForPhrase(
  heard: Heard,
  start: number,
  goalStart: number,
): boolean {
  return (
    measuresBetween(heard, start, goalStart) >=
    assumptions.fewestMeasuresInAPhrase
  );
}
