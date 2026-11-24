/**
 * The tables of `pathShortfall.ts`: the least a path costs up to each event in each state, and from each event in each state on to the latest event,
 * over the events from the first the tables cover. States are the stages, by index, and then the gap.
 * A path can be in a stage only within its span, so only those entries are kept.
 */
import type { PathSpans } from "#state/harmonicAnalysis/engine/ranking/pathSpans.ts";
import {
  gapCostOf,
  isActive,
  isLeftAt,
  linkCostOf,
  type Stage,
  stageAt,
} from "#state/harmonicAnalysis/engine/ranking/pathStage.ts";

type States = Readonly<{
  stages: readonly Stage[];
  spans: PathSpans;
  costAt: (state: number, event: number) => number;
}>;

type Table = (event: number, state: number) => number;

/**
 * Where tables begin when they do not begin at the first event: that event; for each stage then active, by its id,
 * the least cost of a path up to where the stage begins, passing to it there; and the least cost of a path up to the event in the gap.
 * These stand as they did when the music passed the horizon. What a stage itself costs is worked out afresh from where it begins,
 * so that what was learned since about the music it spans is counted, unless the start keeps it.
 */
export type PathStart = Readonly<{
  event: number;
  costsBefore: ReadonlyMap<string, number>;
  /**
   * Whether `costsBefore` also holds what each stage cost from where it begins up to the event before the start, as it stood when the music passed the horizon,
   * so that the stage's cost there is not worked out again.
   */
  keepsOwnCosts: boolean;
  gapCost: number;
  /**
   * By event, up to the start's, the least a path up to the event before cost where it could pass to a hypothesis beginning at the event,
   * as the tables had it when the music passed the horizon. A hypothesis opened since, beginning before the start, is taken up from there.
   */
  enteringCosts: readonly number[];
}>;

/** What each state costs a path at each event, worked out once for every event of each span. */
export function stateCostsOf(
  stages: readonly Stage[],
  spans: PathSpans,
  latest: number,
  gapCostAt: (event: number) => number,
): (state: number, event: number) => number {
  const { first } = spans;
  const gaps: number[] = [];
  for (let event = first; event <= latest; event++)
    gaps[event] = gapCostAt(event);
  const costs = stages.map((stage, index) => {
    const found: number[] = [];
    const from = Math.max(stage.start, first);
    for (let event = from; event <= (spans.lasts[index] ?? -1); event++)
      found.push(stage.costAt(event));
    return found;
  });
  return (state, event) => {
    const cost =
      state === stages.length
        ? gaps[event]
        : costs[state]?.[event - Math.max(stageAt(stages, state).start, first)];
    if (cost === undefined)
      throw new Error(`No cost for state ${state} at event ${event}.`);
    return cost;
  };
}

/** A table kept by stage from its start or the first event covered, with the gap, the last state, kept from the first event covered. Entries not set cost infinitely much. */
function spanTable(stages: readonly Stage[], first: number) {
  const rows = [...stages.map((): number[] => []), []];
  const offsetOf = (state: number) =>
    state === stages.length
      ? first
      : Math.max(stages[state]?.start ?? 0, first);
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
  start?: PathStart,
): Table {
  const { at, set } = spanTable(stages, spans.first);
  const gap = stages.length;
  if (start !== undefined) setStartRow({ stages, spans, costAt }, start, set);
  const from = start === undefined ? 0 : start.event + 1;
  for (let event = from; event <= latest; event += 1) {
    const isFirst = event === 0;
    const fromGap = isFirst ? 0 : at(event - 1, gap);
    const leaving = spans.leaving[event] ?? [];
    /** The least a path costs up to the event before, left there for the stage, or for the gap. */
    const leftFor = (next: Stage | undefined) =>
      isFirst
        ? fromNoneFor(next)
        : Math.min(
            fromGap + fromNoneFor(next),
            ...leaving.map((index) => {
              const stage = stageAt(stages, index);
              return (
                at(event - 1, index) +
                (next === undefined
                  ? gapCostOf(stage, event)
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

/** What a path pays to take the stage up after no hypothesis, or nothing for the gap itself. */
function fromNoneFor(next: Stage | undefined): number {
  return next === undefined ? 0 : linkCostOf(next, undefined);
}

/**
 * Sets the costs up to the first event covered: for each stage, the cost of the path up to where it begins, as the start gives it,
 * and what the stage costs from there. A stage the start does not know, opened since, is taken up after the cheapest path that could pass to it.
 */
function setStartRow(
  { stages, spans, costAt }: States,
  start: PathStart,
  set: (event: number, state: number, cost: number) => void,
): void {
  for (const index of spans.active[start.event] ?? []) {
    const stage = stageAt(stages, index);
    const kept = start.costsBefore.get(stage.id);
    // A stage the start does not know is taken up after the cheapest path that could pass to it, which may be the gap,
    // so one that must follow another is taken as out of reach.
    const entering =
      stage.isTakenUpOnlyAfterAnother === true
        ? Number.POSITIVE_INFINITY
        : (start.enteringCosts[stage.start] ?? 0);
    const before =
      start.keepsOwnCosts && kept !== undefined
        ? kept
        : (kept ?? entering) +
          stage.entryCost +
          ownCostsBefore(stage, start.event);
    set(start.event, index, before + costAt(index, start.event));
  }
  set(start.event, stages.length, start.gapCost);
}

/** What the stage costs a path from where it begins up to the event before the given one. */
export function ownCostsBefore(stage: Stage, event: number): number {
  if (stage.costBefore !== undefined) return stage.costBefore(event);
  let cost = 0;
  for (let at = stage.start; at < event; at++) cost += stage.costAt(at);
  return cost;
}

export function backwardCosts(
  { stages, spans, costAt }: States,
  latest: number,
): Table {
  const { at: before, set } = spanTable(stages, spans.first);
  const gap = stages.length;
  // Nothing comes after the latest event, so the rest of a path from there costs nothing.
  const at: Table = (event, state) =>
    event === latest
      ? state >= 0 && state <= gap
        ? 0
        : Infinity
      : before(event, state);
  for (let event = latest - 1; event >= spans.first; event -= 1) {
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
        toGap + (previous === undefined ? 0 : gapCostOf(previous, next)),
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
