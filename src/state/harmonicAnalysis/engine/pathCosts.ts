/**
 * The tables of `pathShortfall.ts`: the least a path costs up to each event in each state, and from each event in each state on to the latest event.
 * States are the stages, by index, and then the gap. A path can be in a stage only within its span, so only those entries are kept.
 */
import type { PathSpans } from "#state/harmonicAnalysis/engine/pathSpans.ts";
import {
  isActive,
  isLeftAt,
  linkCostOf,
  type Stage,
  stageAt,
} from "#state/harmonicAnalysis/engine/pathStage.ts";

type States = Readonly<{
  stages: readonly Stage[];
  spans: PathSpans;
  costAt: (state: number, event: number) => number;
}>;

type Table = (event: number, state: number) => number;

/** What each state costs a path at each event, worked out once for every event of each span. */
export function stateCostsOf(
  stages: readonly Stage[],
  spans: PathSpans,
  latest: number,
  gapCostAt: (event: number) => number,
): (state: number, event: number) => number {
  const gaps = Array.from({ length: latest + 1 }, (_, event) =>
    gapCostAt(event),
  );
  const costs = stages.map((stage, index) => {
    const found: number[] = [];
    for (let event = stage.start; event <= (spans.lasts[index] ?? -1); event++)
      found.push(stage.costAt(event));
    return found;
  });
  return (state, event) => {
    const cost =
      state === stages.length
        ? gaps[event]
        : costs[state]?.[event - stageAt(stages, state).start];
    if (cost === undefined)
      throw new Error(`No cost for state ${state} at event ${event}.`);
    return cost;
  };
}

/** A table kept by stage from its start, with the gap, the last state, kept from the first event. Entries not set cost infinitely much. */
function spanTable(stages: readonly Stage[]) {
  const rows = [...stages.map((): number[] => []), []];
  const offsetOf = (state: number) =>
    state === stages.length ? 0 : (stages[state]?.start ?? 0);
  const at: Table = (event, state) =>
    rows[state]?.[event - offsetOf(state)] ?? Infinity;
  const set = (event: number, state: number, cost: number) => {
    const row = rows[state];
    if (row === undefined) throw new Error(`No state ${state}.`);
    row[event - offsetOf(state)] = cost;
  };
  return { at, set };
}

export function forwardCosts(
  { stages, spans, costAt }: States,
  latest: number,
): Table {
  const { at, set } = spanTable(stages);
  const gap = stages.length;
  for (let event = 0; event <= latest; event += 1) {
    const isFirst = event === 0;
    const fromGap = isFirst ? 0 : at(event - 1, gap);
    const leaving = spans.leaving[event] ?? [];
    /** The least a path costs up to the event before, left there for the stage, or for the gap. */
    const leftFor = (next: Stage | undefined) =>
      isFirst
        ? 0
        : Math.min(
            fromGap,
            ...leaving.map((index) => {
              const stage = stageAt(stages, index);
              return (
                at(event - 1, index) +
                (next === undefined
                  ? (stage.gapCostAfter ?? 0)
                  : linkCostOf(next, stage))
              );
            }),
          );
    for (const index of spans.active[event] ?? []) {
      const stage = stageAt(stages, index);
      const continued =
        !isFirst && isActive(stage, event - 1)
          ? at(event - 1, index)
          : Infinity;
      const entered =
        stage.start === event ? leftFor(stage) + stage.entryCost : Infinity;
      set(event, index, Math.min(continued, entered) + costAt(index, event));
    }
    set(event, gap, leftFor(undefined) + costAt(gap, event));
  }
  return at;
}

export function backwardCosts(
  { stages, spans, costAt }: States,
  latest: number,
): Table {
  const { at: before, set } = spanTable(stages);
  const gap = stages.length;
  // Nothing comes after the latest event, so the rest of a path from there costs nothing.
  const at: Table = (event, state) =>
    event === latest
      ? state >= 0 && state <= gap
        ? 0
        : Infinity
      : before(event, state);
  for (let event = latest - 1; event >= 0; event -= 1) {
    const next = event + 1;
    const toGap = at(next, gap) + costAt(gap, next);
    const starting = (spans.starting[next] ?? []).map((index) => {
      const stage = stageAt(stages, index);
      return {
        stage,
        cost: stage.entryCost + costAt(index, next) + at(next, index),
      };
    });
    /** The least the rest of a path costs after leaving the stage, or the gap, at the event. */
    const switchedFrom = (previous: Stage | undefined) =>
      Math.min(
        toGap + (previous?.gapCostAfter ?? 0),
        ...starting.map(
          ({ stage, cost }) => cost + linkCostOf(stage, previous),
        ),
      );
    for (const index of spans.active[event] ?? []) {
      const stage = stageAt(stages, index);
      const continued = isActive(stage, next)
        ? costAt(index, next) + at(next, index)
        : Infinity;
      set(
        event,
        index,
        Math.min(
          continued,
          isLeftAt(stage, next) ? switchedFrom(stage) : Infinity,
        ),
      );
    }
    set(event, gap, switchedFrom(undefined));
  }
  return at;
}
