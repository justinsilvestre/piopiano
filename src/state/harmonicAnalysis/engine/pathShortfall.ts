/**
 * Ranks rival hypotheses of one layer as paths through the music heard so far.
 * A path gives every event exactly one hypothesis or none: it follows a hypothesis through its span and passes to another
 * only where one begins, so that the hypotheses it takes in follow one another as chords or keys do.
 * Passing straight from one hypothesis to the next may cost more or less than taking the next up after any other.
 * Each hypothesis is then measured by the best path that takes it in, against the best path of all.
 */

/** A hypothesis as a path can take it in. */
export type Stage = Readonly<{
  id: string;
  start: number;
  /** The event the next hypothesis begins at, or none while the hypothesis may still continue. */
  end: number | undefined;
  /** Whether a path may leave the hypothesis at any event, as for a key, rather than only where its span ends. */
  isLeftAnywhere: boolean;
  /** What the hypothesis costs the path at an event of its span. */
  costAt: (event: number) => number;
  /** What a path pays to take the hypothesis up at its first event. */
  entryCost: number;
  /**
   * What a path pays on top of the entry cost to take the hypothesis up straight after the hypothesis with the given id.
   * It is less than nothing where the hypothesis meets what that one leads a listener to expect. None means nothing, after any hypothesis.
   */
  linkCostAfter?: (previousId: string) => number;
  /** What a path pays to pass from the hypothesis to no hypothesis at all, rather than straight on to another. None means nothing. */
  gapCostAfter?: number;
}>;

/** What a path pays on top of the entry cost to take the stage up straight after the other one, or after none. */
export function linkCostOf(stage: Stage, previous: Stage | undefined): number {
  return previous === undefined || stage.linkCostAfter === undefined
    ? 0
    : stage.linkCostAfter(previous.id);
}

/** The cheapest cost of a path up to each event in each state, and from each event in each state to the latest event. The gap is the last state. */
export type PathTables = Readonly<{
  stages: readonly Stage[];
  latest: number;
  gapCostAt: (event: number) => number;
  /** By event, then state: the least a path up to the event, ending there in the state, costs. */
  forward: readonly (readonly number[])[];
  /** By event, then state: the least the rest of a path costs after the event, from the state. */
  backward: readonly (readonly number[])[];
}>;

export function pathTables(
  stages: readonly Stage[],
  latest: number,
  gapCostAt: (event: number) => number,
): PathTables {
  return {
    stages,
    latest,
    gapCostAt,
    forward: forwardCosts(stages, latest, gapCostAt),
    backward: backwardCosts(stages, latest, gapCostAt),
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
  const { stages, latest } = tables;
  const best = Math.min(...(tables.forward[latest] ?? [Infinity]));
  return new Map(
    stages.map((stage, index) => [
      stage.id,
      (bestMeetingOf(tables, index)?.cost ?? Infinity) - best,
    ]),
  );
}

/** The event at which the best path through the hypothesis costs least to reach and go on from, and that cost. */
export function bestMeetingOf(
  { stages, latest, forward, backward }: PathTables,
  index: number,
): Readonly<{ event: number; cost: number }> | undefined {
  const stage = stages[index];
  if (stage === undefined) return undefined;
  let found: { event: number; cost: number } | undefined;
  for (let event = stage.start; event <= latest; event += 1) {
    const cost =
      (forward[event]?.[index] ?? Infinity) +
      (backward[event]?.[index] ?? Infinity);
    if (found === undefined || cost < found.cost) found = { event, cost };
  }
  return found;
}

/** The gap is the last state, after every stage. */
function forwardCosts(
  stages: readonly Stage[],
  latest: number,
  gapCostAt: (event: number) => number,
): readonly (readonly number[])[] {
  const rows: number[][] = [];
  for (let event = 0; event <= latest; event += 1) {
    const before = rows[event - 1];
    const leaving = stages.flatMap((stage, index) =>
      isLeftAt(stage, event)
        ? [{ stage, cost: before?.[index] ?? Infinity }]
        : [],
    );
    const fromGap =
      before === undefined ? 0 : (before[stages.length] ?? Infinity);
    /** The least a path costs up to the event before, left there for the stage, or for the gap. */
    const leftFor = (next: Stage | undefined) =>
      before === undefined
        ? 0
        : Math.min(
            fromGap,
            ...leaving.map(
              ({ stage, cost }) =>
                cost +
                (next === undefined
                  ? (stage.gapCostAfter ?? 0)
                  : linkCostOf(next, stage)),
            ),
          );
    const row = stages.map((stage, index) => {
      if (!isActive(stage, event)) return Infinity;
      const continued =
        before !== undefined && isActive(stage, event - 1)
          ? (before[index] ?? Infinity)
          : Infinity;
      const entered =
        stage.start === event ? leftFor(stage) + stage.entryCost : Infinity;
      return Math.min(continued, entered) + stage.costAt(event);
    });
    row.push(leftFor(undefined) + gapCostAt(event));
    rows.push(row);
  }
  return rows;
}

function backwardCosts(
  stages: readonly Stage[],
  latest: number,
  gapCostAt: (event: number) => number,
): readonly (readonly number[])[] {
  const rows: number[][] = [];
  rows[latest] = [...stages.map(() => 0), 0];
  for (let event = latest - 1; event >= 0; event -= 1) {
    const after = rows[event + 1] ?? [];
    const next = event + 1;
    const toGap = (after[stages.length] ?? Infinity) + gapCostAt(next);
    const starting = stages.flatMap((stage, index) =>
      stage.start === next
        ? [
            {
              stage,
              cost:
                stage.entryCost +
                stage.costAt(next) +
                (after[index] ?? Infinity),
            },
          ]
        : [],
    );
    /** The least the rest of a path costs after leaving the stage, or the gap, at the event. */
    const switchedFrom = (previous: Stage | undefined) =>
      Math.min(
        toGap + (previous?.gapCostAfter ?? 0),
        ...starting.map(
          ({ stage, cost }) => cost + linkCostOf(stage, previous),
        ),
      );
    const row = stages.map((stage, index) => {
      if (!isActive(stage, event)) return Infinity;
      const continued = isActive(stage, next)
        ? stage.costAt(next) + (after[index] ?? Infinity)
        : Infinity;
      return Math.min(
        continued,
        isLeftAt(stage, next) ? switchedFrom(stage) : Infinity,
      );
    });
    row.push(switchedFrom(undefined));
    rows[event] = row;
  }
  return rows;
}

export function isActive(stage: Stage, event: number): boolean {
  return stage.start <= event && (stage.end === undefined || event < stage.end);
}

/** Whether a path through the hypothesis at the event before may pass to another at this event. */
export function isLeftAt(stage: Stage, event: number): boolean {
  return (
    stage.end === event ||
    (stage.isLeftAnywhere && isActive(stage, event - 1) && stage.start < event)
  );
}
