/**
 * Tracing paths through the tables of `pathShortfall.ts`: the best path of all, and the best path through a given hypothesis,
 * each as the hypotheses it takes in, in order, with the events each one is taken in for.
 */
import type { Segment } from "#state/harmonicAnalysis/analysis.ts";
import {
  bestMeetingOf,
  isActive,
  isLeftAt,
  linkCostOf,
  type PathTables,
} from "#state/harmonicAnalysis/engine/pathShortfall.ts";

/** Costs this close are the same cost, since sums of fractions may differ in their last digits. */
const TOLERANCE = 1e-9;

/** The hypotheses on the best path of all, in order. */
export function bestPath(tables: PathTables): readonly Segment[] {
  const last = tables.forward[tables.latest] ?? [];
  const least = Math.min(...last);
  const state = last.findIndex((cost) => cost <= least + TOLERANCE);
  return state < 0
    ? []
    : segmentsOf(tables, tracedBack(tables, tables.latest, state));
}

/** The hypotheses on the best path through the given hypothesis, in order. */
export function pathThrough(
  tables: PathTables,
  id: string,
): readonly Segment[] {
  const index = tables.stages.findIndex((stage) => stage.id === id);
  const meeting = bestMeetingOf(tables, index);
  if (meeting === undefined || meeting.cost === Infinity) return [];
  return segmentsOf(tables, [
    ...tracedBack(tables, meeting.event, index),
    ...tracedOn(tables, meeting.event, index).slice(1),
  ]);
}

/** The state at each event up to the given one, on the cheapest path that ends there in the given state. */
function tracedBack(
  tables: PathTables,
  event: number,
  state: number,
): readonly number[] {
  const states = [state];
  let current = state;
  for (let at = event; at > 0; at -= 1) {
    current = previousState(tables, at, current);
    states.unshift(current);
  }
  return states;
}

function previousState(
  { stages, gapCostAt, forward }: PathTables,
  event: number,
  state: number,
): number {
  const before = forward[event - 1] ?? [];
  const reached = forward[event]?.[state] ?? Infinity;
  const stage = stages[state];
  const local = stage === undefined ? gapCostAt(event) : stage.costAt(event);
  if (
    stage !== undefined &&
    isActive(stage, event - 1) &&
    isSame((before[state] ?? Infinity) + local, reached)
  )
    return state;
  const entry = stage === undefined ? 0 : stage.entryCost;
  const target = reached - local - entry;
  const gap = stages.length;
  if (isSame(before[gap] ?? Infinity, target)) return gap;
  const left = stages.findIndex(
    (each, index) =>
      isLeftAt(each, event) &&
      isSame(
        (before[index] ?? Infinity) +
          (stage === undefined
            ? (each.gapCostAfter ?? 0)
            : linkCostOf(stage, each)),
        target,
      ),
  );
  return left < 0 ? gap : left;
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
  { stages, backward }: PathTables,
  event: number,
  state: number,
): number {
  const next = event + 1;
  const after = backward[next] ?? [];
  const rest = backward[event]?.[state] ?? Infinity;
  const stage = stages[state];
  const gap = stages.length;
  if (
    stage !== undefined &&
    isActive(stage, next) &&
    isSame(stage.costAt(next) + (after[state] ?? Infinity), rest)
  )
    return state;
  const entered = stages.findIndex(
    (each, index) =>
      each.start === next &&
      isSame(
        each.entryCost +
          linkCostOf(each, stage) +
          each.costAt(next) +
          (after[index] ?? Infinity),
        rest,
      ),
  );
  return entered < 0 ? gap : entered;
}

function isSame(first: number, second: number): boolean {
  return (
    first === second ||
    Math.abs(first - second) <= TOLERANCE * Math.max(1, Math.abs(second))
  );
}

/** The hypotheses the states take in, one after another, leaving out the gap. The states are those of events 0 on. */
function segmentsOf(
  { stages }: PathTables,
  states: readonly number[],
): readonly Segment[] {
  const segments: Segment[] = [];
  states.forEach((state, event) => {
    const id = stages[state]?.id;
    const last = segments.at(-1);
    if (id === undefined) return;
    if (last?.id === id && last.to === event)
      segments[segments.length - 1] = { ...last, to: event + 1 };
    else segments.push({ id, from: event, to: event + 1 });
  });
  return segments;
}
