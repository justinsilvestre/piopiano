import { describe, expect, it } from "vitest";
import { pathShortfalls } from "#state/harmonicAnalysis/engine/pathShortfall.ts";
import type { Stage } from "#state/harmonicAnalysis/engine/pathStage.ts";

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

  it("charges a path for the events it gives no hypothesis", () => {
    const shortfalls = pathShortfalls(
      [stage("late", 1, undefined)],
      2,
      () => 2,
    );
    expect(shortfalls.get("late")).toBe(0);
  });
});
