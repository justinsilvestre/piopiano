import { describe, expect, it } from "vitest";
import type { Segment } from "#state/harmonicAnalysis/analysis.ts";
import { pathTables } from "#state/harmonicAnalysis/engine/ranking/pathShortfall.ts";
import type { Stage } from "#state/harmonicAnalysis/engine/ranking/pathStage.ts";
import {
  bestPath,
  pathThrough,
} from "#state/harmonicAnalysis/engine/ranking/pathTrace.ts";

function stage(
  id: string,
  start: number,
  end: number | undefined,
  costs: Readonly<Record<number, number>> = {},
): Stage {
  return {
    id,
    start,
    end,
    isLeftAnywhere: false,
    costAt: (event) => costs[event] ?? 0,
    entryCost: 1,
  };
}

/** One long hypothesis against two short ones that follow each other, with a rival to the second. */
const tables = () =>
  pathTables(
    [
      stage("long", 0, undefined, { 2: 5 }),
      stage("first", 0, 2),
      stage("second", 2, undefined),
      stage("rival", 2, undefined, { 3: 1 }),
    ],
    3,
    () => 100,
  );

const idsOf = (segments: readonly Segment[]) =>
  segments.map((segment) => segment.id);

describe("bestPath", () => {
  it("lists the hypotheses of the cheapest path in order", () => {
    expect(idsOf(bestPath(tables()))).toEqual(["first", "second"]);
  });
});

describe("bestPath with a cost of passing between hypotheses", () => {
  /** The long hypothesis, cheaper alone, against two short ones whose passage from the first to the second costs less than nothing. */
  const linked = () =>
    pathTables(
      [
        stage("long", 0, undefined, { 2: 1 }),
        stage("first", 0, 2),
        {
          ...stage("second", 2, undefined),
          linkCostAfter: (id) => (id === "first" ? -1 : 0),
        },
      ],
      3,
      () => 100,
    );

  it("takes the passage into account", () => {
    expect(idsOf(bestPath(linked()))).toEqual(["first", "second"]);
  });

  it("traces the passage on from the first", () => {
    expect(idsOf(pathThrough(linked(), "first"))).toEqual(["first", "second"]);
  });
});

describe("pathThrough", () => {
  it("gives each hypothesis the events the path takes it in for", () => {
    expect(pathThrough(tables(), "rival")).toEqual([
      { id: "first", from: 0, to: 2 },
      { id: "rival", from: 2, to: 4 },
    ]);
  });

  it("lists the cheapest path that takes in the given hypothesis", () => {
    expect(idsOf(pathThrough(tables(), "rival"))).toEqual(["first", "rival"]);
  });

  it("gives a hypothesis that covers everything a path of its own", () => {
    expect(idsOf(pathThrough(tables(), "long"))).toEqual(["long"]);
  });
});
