/**
 * Ranks rival hypotheses of one layer as paths through the music heard so far.
 * A path gives every event exactly one hypothesis or none: it follows a hypothesis through its span and passes to another
 * only where one begins, so that the hypotheses it takes in follow one another as chords or keys do.
 * Passing straight from one hypothesis to the next may cost more or less than taking the next up after any other.
 * Each hypothesis is then measured by the best path that takes it in, against the best path of all.
 */

import {
  backwardCosts,
  forwardCosts,
  stateCostsOf,
} from "#state/harmonicAnalysis/engine/pathCosts.ts";
import {
  type PathSpans,
  pathSpansOf,
} from "#state/harmonicAnalysis/engine/pathSpans.ts";
import type { Stage } from "#state/harmonicAnalysis/engine/pathStage.ts";

/**
 * The cheapest cost of a path up to each event in each state, and from each event in each state to the latest event.
 * States are the stages, by index, and then the gap, for no hypothesis at all.
 */
export type PathTables = Readonly<{
  stages: readonly Stage[];
  latest: number;
  spans: PathSpans;
  /** What the state costs a path at the event. */
  costAt: (state: number, event: number) => number;
  /** The least a path up to the event, ending there in the state, costs. */
  forwardAt: (event: number, state: number) => number;
  /** The least the rest of a path costs after the event, from the state. */
  backwardAt: (event: number, state: number) => number;
}>;

export function pathTables(
  stages: readonly Stage[],
  latest: number,
  gapCostAt: (event: number) => number,
): PathTables {
  const spans = pathSpansOf(stages, latest);
  const costAt = stateCostsOf(stages, spans, latest, gapCostAt);
  const states = { stages, spans, costAt };
  return {
    stages,
    latest,
    spans,
    costAt,
    forwardAt: forwardCosts(states, latest),
    backwardAt: backwardCosts(states, latest),
  };
}

/**
 * For each hypothesis, how much more the best path through it costs than the best path of all, up to the latest event.
 * `gapCostAt` is what an event costs a path that gives it no hypothesis.
 */
export function pathShortfalls(
  stages: readonly Stage[],
  latest: number,
  gapCostAt: (event: number) => number,
): ReadonlyMap<string, number> {
  return shortfallsOf(pathTables(stages, latest, gapCostAt));
}

/** For each hypothesis in the tables, how much more the best path through it costs than the best path of all. */
export function shortfallsOf(tables: PathTables): ReadonlyMap<string, number> {
  const best = leastOf(tables);
  return new Map(
    tables.stages.map((stage, index) => [
      stage.id,
      (bestMeetingOf(tables, index)?.cost ?? Infinity) - best,
    ]),
  );
}

/** What the best path of all costs. */
export function leastOf({
  stages,
  latest,
  spans,
  forwardAt,
}: PathTables): number {
  const active = spans.active[latest] ?? [];
  return Math.min(
    ...active.map((state) => forwardAt(latest, state)),
    forwardAt(latest, stages.length),
  );
}

/** The event at which the best path through the hypothesis costs least to reach and go on from, and that cost. */
export function bestMeetingOf(
  { stages, latest, spans, forwardAt, backwardAt }: PathTables,
  index: number,
): Readonly<{ event: number; cost: number }> | undefined {
  const stage = stages[index];
  if (stage === undefined) return undefined;
  let found: { event: number; cost: number } | undefined;
  for (let event = stage.start; event <= (spans.lasts[index] ?? -1); event++) {
    const cost = forwardAt(event, index) + backwardAt(event, index);
    if (found === undefined || cost < found.cost) found = { event, cost };
  }
  // A hypothesis whose span is empty, though it begins by the latest event, is met by no path, so it is met at its start at no finite cost.
  return (
    found ??
    (stage.start <= latest ? { event: stage.start, cost: Infinity } : undefined)
  );
}
