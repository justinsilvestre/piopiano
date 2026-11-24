/**
 * Ranks rival hypotheses of one layer as paths through the music heard so far.
 * A path gives every event exactly one hypothesis or none: it follows a hypothesis through its span and passes to another
 * only where one begins, so that the hypotheses it takes in follow one another as chords do.
 * Passing straight from one hypothesis to the next may cost more or less than taking the next up after any other.
 * Each hypothesis is then measured by the best path that takes it in, against the best path of all.
 */

import {
  backwardCosts,
  forwardCosts,
  ownCostsBefore,
  type PathStart,
  stateCostsOf,
} from "#state/harmonicAnalysis/engine/ranking/pathCosts.ts";
import {
  type PathSpans,
  pathSpansOf,
} from "#state/harmonicAnalysis/engine/ranking/pathSpans.ts";
import {
  type Stage,
  stageAt,
} from "#state/harmonicAnalysis/engine/ranking/pathStage.ts";

/**
 * The cheapest cost of a path up to each event in each state, and from each event in each state to the latest event.
 * States are the stages, by index, and then the gap, for no hypothesis at all.
 */
export type PathTables = Readonly<{
  stages: readonly Stage[];
  /** The first event the tables cover: the start's, or the first event of the passage. */
  first: number;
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
  start?: PathStart,
): PathTables {
  const first = start?.event ?? 0;
  const spans = pathSpansOf(stages, latest, first);
  const costAt = stateCostsOf(stages, spans, latest, gapCostAt);
  const states = { stages, spans, costAt };
  return {
    stages,
    first,
    latest,
    spans,
    costAt,
    forwardAt: forwardCosts(states, latest, start),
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

/**
 * Where tables that begin at the given event start from, as these tables have it: for each stage active there, the least cost of a path
 * up to where it begins, or, where the start keeps own costs, up to the event before; the gap's cost there; and the costs of passing to
 * a hypothesis at each event up to it, those before these tables' first event as the start they began from had them.
 */
export function pathStartAt(
  tables: PathTables,
  event: number,
  before?: PathStart,
  keepsOwnCosts = false,
): PathStart {
  const { stages, spans, forwardAt, costAt, first } = tables;
  const enteringCosts = [...(before?.enteringCosts ?? [])];
  for (let at = first + 1; at <= event; at++)
    enteringCosts[at] = Math.min(
      forwardAt(at - 1, stages.length),
      ...(spans.leaving[at] ?? []).map((index) => forwardAt(at - 1, index)),
    );
  /** What the stage costs a path from where it begins up to the event, as these tables have it. */
  const ownCostUpTo = (index: number) => {
    const stage = stageAt(stages, index);
    let cost = ownCostsBefore(stage, first);
    for (let at = Math.max(stage.start, first); at <= event; at++)
      cost += costAt(index, at);
    return cost;
  };
  return {
    event,
    costsBefore: new Map(
      (spans.active[event] ?? []).map((index) => {
        const stage = stageAt(stages, index);
        return [
          stage.id,
          keepsOwnCosts
            ? forwardAt(event, index) - costAt(index, event)
            : forwardAt(event, index) - stage.entryCost - ownCostUpTo(index),
        ];
      }),
    ),
    keepsOwnCosts,
    gapCost: forwardAt(event, stages.length),
    enteringCosts,
  };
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
  { stages, first, latest, spans, forwardAt, backwardAt }: PathTables,
  index: number,
): Readonly<{ event: number; cost: number }> | undefined {
  const stage = stages[index];
  if (stage === undefined) return undefined;
  let found: { event: number; cost: number } | undefined;
  const from = Math.max(stage.start, first);
  for (let event = from; event <= (spans.lasts[index] ?? -1); event++) {
    const cost = forwardAt(event, index) + backwardAt(event, index);
    if (found === undefined || cost < found.cost) found = { event, cost };
  }
  // A hypothesis whose span is empty, though it begins by the latest event, is met by no path, so it is met at its start at no finite cost.
  return (
    found ??
    (stage.start <= latest ? { event: stage.start, cost: Infinity } : undefined)
  );
}
