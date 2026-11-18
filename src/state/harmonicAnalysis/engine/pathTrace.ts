/**
 * Tracing paths through the tables of `pathShortfall.ts`: the best path of all, and the best path through a given hypothesis,
 * each as the hypotheses it takes in, in order, with the events each one is taken in for.
 */
import type { Segment } from "#state/harmonicAnalysis/analysis.ts";
import {
  bestMeetingOf,
  leastOf,
  type PathTables,
} from "#state/harmonicAnalysis/engine/pathShortfall.ts";
import {
  isActive,
  linkCostOf,
  stageAt,
} from "#state/harmonicAnalysis/engine/pathStage.ts";

/** Costs this close are the same cost, since sums of fractions may differ in their last digits. */
const TOLERANCE = 1e-9;

/** The hypotheses on the best path of all, in order. */
export function bestPath(tables: PathTables): readonly Segment[] {
  const state = firstBestState(tables);
  return state < 0
    ? []
    : segmentsOf(tables, tracedBack(tables, tables.latest, state));
}

/** The first state, in order, in which a path to the latest event costs as little as the best path of all. */
function firstBestState(tables: PathTables): number {
  const { stages, latest, spans, forwardAt } = tables;
  const least = leastOf(tables);
  // Where no path reaches the latest event at a finite cost, every state is as good as the best, so the first is taken.
  if (least === Infinity) return 0;
  const isBest = (state: number) =>
    forwardAt(latest, state) <= least + TOLERANCE;
  const found = (spans.active[latest] ?? []).find(isBest);
  if (found !== undefined) return found;
  return isBest(stages.length) ? stages.length : -1;
}

/** The hypotheses on the best path through the given hypothesis, in order. */
export function pathThrough(
  tables: PathTables,
  id: string,
): readonly Segment[] {
  const index = indexesOf(tables.stages).get(id) ?? -1;
  const meeting = bestMeetingOf(tables, index);
  if (meeting === undefined || meeting.cost === Infinity) return [];
  return segmentsOf(tables, [
    ...tracedBack(tables, meeting.event, index),
    ...tracedOn(tables, meeting.event, index).slice(1),
  ]);
}

const indexesByStages = new WeakMap<
  PathTables["stages"],
  ReadonlyMap<string, number>
>();

/** The index of the first stage with each id. */
function indexesOf(stages: PathTables["stages"]): ReadonlyMap<string, number> {
  const known = indexesByStages.get(stages);
  if (known !== undefined) return known;
  const found = new Map<string, number>();
  stages.forEach((stage, index) => {
    if (!found.has(stage.id)) found.set(stage.id, index);
  });
  indexesByStages.set(stages, found);
  return found;
}

/** The state at each event up to the given one, on the cheapest path that ends there in the given state. */
function tracedBack(
  tables: PathTables,
  event: number,
  state: number,
): readonly number[] {
  const states = [state];
  let current = state;
  for (let at = event; at > tables.first; at -= 1) {
    current = previousState(tables, at, current);
    states.push(current);
  }
  return states.reverse();
}

function previousState(
  { stages, spans, costAt, forwardAt }: PathTables,
  event: number,
  state: number,
): number {
  const reached = forwardAt(event, state);
  const stage = stages[state];
  const local = costAt(state, event);
  if (
    stage !== undefined &&
    isActive(stage, event - 1) &&
    isSame(forwardAt(event - 1, state) + local, reached)
  )
    return state;
  const entry = stage === undefined ? 0 : stage.entryCost;
  const target = reached - local - entry;
  const gap = stages.length;
  if (isSame(forwardAt(event - 1, gap), target)) return gap;
  const left = (spans.leaving[event] ?? []).find((index) => {
    const each = stageAt(stages, index);
    return isSame(
      forwardAt(event - 1, index) +
        (stage === undefined
          ? (each.gapCostAfter ?? 0)
          : linkCostOf(stage, each)),
      target,
    );
  });
  return left ?? gap;
}

/** The state at each event from the given one on, on the cheapest way on from the given state. */
function tracedOn(
  tables: PathTables,
  event: number,
  state: number,
): readonly number[] {
  const states = [state];
  let current = state;
  for (let at = event; at < tables.latest; at += 1) {
    current = nextState(tables, at, current);
    states.push(current);
  }
  return states;
}

function nextState(
  { stages, spans, costAt, backwardAt }: PathTables,
  event: number,
  state: number,
): number {
  const next = event + 1;
  const rest = backwardAt(event, state);
  const stage = stages[state];
  const gap = stages.length;
  if (
    stage !== undefined &&
    isActive(stage, next) &&
    isSame(costAt(state, next) + backwardAt(next, state), rest)
  )
    return state;
  const entered = (spans.starting[next] ?? []).find((index) => {
    const each = stageAt(stages, index);
    return isSame(
      each.entryCost +
        linkCostOf(each, stage) +
        costAt(index, next) +
        backwardAt(next, index),
      rest,
    );
  });
  return entered ?? gap;
}

function isSame(first: number, second: number): boolean {
  return (
    first === second ||
    Math.abs(first - second) <= TOLERANCE * Math.max(1, Math.abs(second))
  );
}

/** The hypotheses the states take in, one after another, leaving out the gap. The states are those of the events from the first the tables cover. */
function segmentsOf(
  { stages, first }: PathTables,
  states: readonly number[],
): readonly Segment[] {
  const segments: Segment[] = [];
  states.forEach((state, index) => {
    const event = first + index;
    const id = stages[state]?.id;
    const last = segments.at(-1);
    if (id === undefined) return;
    if (last?.id === id && last.to === event)
      segments[segments.length - 1] = { ...last, to: event + 1 };
    else segments.push({ id, from: event, to: event + 1 });
  });
  return segments;
}
