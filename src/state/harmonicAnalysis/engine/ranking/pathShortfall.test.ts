import { describe, expect, it } from "vitest";
import {
  type PathTables,
  pathShortfalls,
  pathStartAt,
  pathTables,
  shortfallsOf,
} from "#state/harmonicAnalysis/engine/ranking/pathShortfall.ts";
import type { Stage } from "#state/harmonicAnalysis/engine/ranking/pathStage.ts";
import { bestPath } from "#state/harmonicAnalysis/engine/ranking/pathTrace.ts";

function stage(
  id: string,
  start: number,
  end: number | undefined,
  costs: Readonly<Record<number, number>> = {},
  isLeftAnywhere = false,
): Stage {
  return {
    id,
    start,
    end,
    isLeftAnywhere,
    costAt: (event) => costs[event] ?? 0,
    entryCost: 1,
  };
}

const NO_GAPS = () => 100;

describe("pathShortfalls", () => {
  it("gives the hypothesis on the best path no shortfall", () => {
    const shortfalls = pathShortfalls(
      [stage("long", 0, undefined), stage("short", 0, 2, { 1: 3 })],
      3,
      NO_GAPS,
    );
    expect(shortfalls.get("long")).toBe(0);
  });

  it("measures a rival by the best path through it", () => {
    const shortfalls = pathShortfalls(
      [
        stage("long", 0, undefined),
        stage("short", 0, 2, { 1: 3 }),
        stage("rest", 2, undefined),
      ],
      3,
      NO_GAPS,
    );
    expect(shortfalls.get("short")).toBe(4);
  });

  it("lets a path pass from a hypothesis to the one that begins where it ends", () => {
    const shortfalls = pathShortfalls(
      [
        stage("long", 0, undefined, { 2: 5 }),
        stage("first", 0, 2),
        stage("second", 2, undefined),
      ],
      3,
      NO_GAPS,
    );
    expect(shortfalls.get("long")).toBe(4);
  });

  it("lets a path leave a hypothesis left anywhere for one that begins later", () => {
    const shortfalls = pathShortfalls(
      [
        stage("old", 0, undefined, { 2: 3, 3: 3 }, true),
        stage("new", 2, undefined, {}, true),
      ],
      3,
      NO_GAPS,
    );
    expect(shortfalls.get("old")).toBe(0);
  });

  it("charges a path what passing straight from one hypothesis to the next costs", () => {
    const shortfalls = pathShortfalls(
      [
        stage("long", 0, undefined, { 2: 1 }),
        stage("first", 0, 2),
        {
          ...stage("second", 2, undefined),
          linkCostAfter: (id) => (id === "first" ? -1 : 0),
        },
      ],
      3,
      NO_GAPS,
    );
    expect(shortfalls.get("long")).toBe(1);
  });

  it("charges a path what passing from a hypothesis to no hypothesis at all costs", () => {
    const shortfalls = pathShortfalls(
      [
        stage("whole", 0, undefined, { 2: 2 }),
        { ...stage("ended", 0, 2), gapCostAfter: 3 },
      ],
      3,
      () => 1,
    );
    expect(shortfalls.get("ended")).toBe(3);
  });

  describe("given a hypothesis taken up only straight after another", () => {
    const after = (previousId: string) =>
      previousId === "first" ? 0 : Number.POSITIVE_INFINITY;
    const following = {
      ...stage("following", 2, undefined),
      isTakenUpOnlyAfterAnother: true,
      linkCostAfter: after,
    };

    it("lets a path take it up after the hypothesis it may follow", () => {
      const shortfalls = pathShortfalls(
        [stage("first", 0, 2), following],
        3,
        NO_GAPS,
      );
      expect(shortfalls.get("following")).toBe(0);
    });

    it("lets no path take it up after no hypothesis", () => {
      const shortfalls = pathShortfalls(
        [stage("whole", 0, undefined, { 2: 5 }), following],
        3,
        () => 0,
      );
      expect(shortfalls.get("following")).toBe(Number.POSITIVE_INFINITY);
    });
  });

  it("charges a path for the events it gives no hypothesis", () => {
    const shortfalls = pathShortfalls(
      [stage("late", 1, undefined)],
      2,
      () => 2,
    );
    expect(shortfalls.get("late")).toBe(0);
  });
});

/** A few stages with costs from a fixed sequence of numbers, so that every run checks the same ones. */
function stagesFrom(seed: number): readonly Stage[] {
  let next = seed;
  const draw = (below: number) => {
    next = (next * 1103515245 + 12345) % 2147483648;
    return next % below;
  };
  return Array.from({ length: 8 }, (_, index) => {
    const start = draw(10);
    const length = 1 + draw(6);
    const costs = Object.fromEntries(
      Array.from({ length: 16 }, (_, event) => [event, draw(4)]),
    );
    return stage(
      `stage ${index}`,
      start,
      length === 6 ? undefined : start + length,
      costs,
      draw(2) === 1,
    );
  });
}

describe("pathTables from a start", () => {
  const LATEST = 15;
  const FIRST = 6;
  const gapCostAt = (event: number) => 2 + (event % 3);

  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const stages = stagesFrom(seed);
    const whole = pathTables(stages, LATEST, gapCostAt);
    const fromStart = pathTables(
      stages,
      LATEST,
      gapCostAt,
      pathStartAt(whole, FIRST),
    );

    it(`gives the best path from the start as the whole tables do (seed ${seed})`, () => {
      const clipped = bestPath(whole)
        .filter((segment) => segment.to > FIRST)
        .map((segment) => ({
          ...segment,
          from: Math.max(segment.from, FIRST),
        }));
      expect(bestPath(fromStart)).toEqual(clipped);
    });

    it(`gives a hypothesis that begins after the start the same shortfall (seed ${seed})`, () => {
      const later = stages.filter((each) => each.start > FIRST);
      const shortfalls = (tables: typeof whole) =>
        later.map((each) => shortfallsOf(tables).get(each.id));
      expect(shortfalls(fromStart)).toEqual(shortfalls(whole));
    });
  }

  describe("given a hypothesis opened after the start was taken, beginning before it", () => {
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const stages = stagesFrom(seed);
      const late = stages.find(
        (each) =>
          !each.isLeftAnywhere &&
          each.start < FIRST &&
          (each.end === undefined || each.end > FIRST + 1),
      );
      if (late === undefined) continue;
      const others = stages.filter((each) => each !== late);
      const start = pathStartAt(pathTables(others, LATEST, gapCostAt), FIRST);
      it(`gives it the shortfall the whole tables give it (seed ${seed})`, () => {
        expect(
          shortfallsOf(pathTables(stages, LATEST, gapCostAt, start)).get(
            late.id,
          ),
        ).toBeCloseTo(
          shortfallsOf(pathTables(stages, LATEST, gapCostAt)).get(late.id) ??
            Number.NaN,
        );
      });
    }
  });
});

describe("pathTables from a start that keeps own costs", () => {
  const LATEST = 15;
  const FIRST = 6;
  const gapCostAt = (event: number) => 2 + (event % 3);
  /** The stages with every cost before the start raised, as if what was learned since had changed them. */
  const raisedBefore = (stages: readonly Stage[]) =>
    stages.map((each) => ({
      ...each,
      costAt: (event: number) => each.costAt(event) + (event < FIRST ? 5 : 0),
    }));
  const fromFirst = (tables: PathTables) =>
    bestPath(tables)
      .filter((segment) => segment.to > FIRST)
      .map((segment) => ({ ...segment, from: Math.max(segment.from, FIRST) }));

  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const stages = stagesFrom(seed);
    const whole = pathTables(stages, LATEST, gapCostAt);
    const start = pathStartAt(whole, FIRST, undefined, true);

    it(`gives the best path from the start as the whole tables do (seed ${seed})`, () => {
      expect(bestPath(pathTables(stages, LATEST, gapCostAt, start))).toEqual(
        fromFirst(whole),
      );
    });

    it(`does not weigh again what a hypothesis cost before the start (seed ${seed})`, () => {
      expect(
        bestPath(pathTables(raisedBefore(stages), LATEST, gapCostAt, start)),
      ).toEqual(fromFirst(whole));
    });

    it(`gives a hypothesis that begins after the start the same shortfall (seed ${seed})`, () => {
      const later = stages.filter((each) => each.start > FIRST);
      const shortfalls = (tables: PathTables) =>
        later.map((each) => shortfallsOf(tables).get(each.id));
      expect(
        shortfalls(pathTables(raisedBefore(stages), LATEST, gapCostAt, start)),
      ).toEqual(shortfalls(whole));
    });
  }
});
