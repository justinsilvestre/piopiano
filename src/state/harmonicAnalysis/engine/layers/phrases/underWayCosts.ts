/**
 * What the stretches between the events heard cost a phrase by their length in measures, summed from an event on.
 * The sums from each event are kept for the passage and extended as events are heard, so that a phrase that began long ago
 * costs no more to look up than one that began just now. They are added up event by event, as summing each time would.
 */
import type { Heard } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import type { Observations } from "#state/harmonicAnalysis/engine/observations/observations.ts";

const sumsByPassage = new WeakMap<Observations, Map<string, number[]>>();

/**
 * What the events after the given one and before the second cost, each the length in measures of the stretch from the event before it
 * times the cost per measure.
 */
export function underWayCostBetween(
  heard: Heard,
  after: number,
  before: number,
  perMeasure: number,
): number {
  const count = Math.max(0, before - 1 - after);
  if (count === 0) return 0;
  const sums = sumsFrom(heard, after, perMeasure);
  for (let index = sums.length; index <= count; index++) {
    const event = after + index;
    if (event > heard.eventIndex) break;
    sums.push(
      (sums[index - 1] as number) + measuresUpTo(heard, event) * perMeasure,
    );
  }
  let cost = sums[count];
  if (cost !== undefined) return cost;
  // Events not heard yet cost nothing, and are not kept.
  cost = sums.at(-1) as number;
  for (let event = after + sums.length; event < before; event++)
    cost += measuresUpTo(heard, event) * perMeasure;
  return cost;
}

function sumsFrom(heard: Heard, after: number, perMeasure: number): number[] {
  const byStart = sumsByPassage.get(heard.observations) ?? new Map();
  sumsByPassage.set(heard.observations, byStart);
  const key = `${after}:${perMeasure}`;
  const sums = byStart.get(key) ?? [0];
  byStart.set(key, sums);
  return sums;
}

/** How long the stretch from the event before to the given one lasts, in measures. */
export function measuresUpTo(heard: Heard, event: number): number {
  const at = heard.events[event];
  const before = heard.events[event - 1];
  return at === undefined || before === undefined
    ? 0
    : (at.onset - before.onset) / at.measureLength;
}
