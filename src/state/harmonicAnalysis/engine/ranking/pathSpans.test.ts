import { describe, expect, it } from "vitest";
import { pathSpansOf } from "#state/harmonicAnalysis/engine/ranking/pathSpans.ts";
import {
  isActive,
  isLeftAt,
  type Stage,
} from "#state/harmonicAnalysis/engine/ranking/pathStage.ts";

function stage(
  start: number,
  end: number | undefined,
  isLeftAnywhere = false,
): Stage {
  return {
    id: `${start}-${end}`,
    start,
    end,
    isLeftAnywhere,
    costAt: () => 0,
    entryCost: 0,
  };
}

/** The events at which the stage, the only one, is listed as left, up to the latest event. */
function leftAt(only: Stage, latest: number): readonly number[] {
  return pathSpansOf([only], latest).leaving.flatMap((indexes, event) =>
    indexes.length > 0 ? [event] : [],
  );
}

/** A few stages from a fixed sequence of numbers, so that every run checks the same ones. */
function stagesFrom(seed: number): readonly Stage[] {
  let next = seed;
  const draw = (below: number) => {
    next = (next * 1103515245 + 12345) % 2147483648;
    return next % below;
  };
  return Array.from({ length: 6 }, () => {
    const start = draw(8);
    const length = draw(5);
    return stage(
      start,
      length === 4 ? undefined : start + length,
      draw(2) === 1,
    );
  });
}

describe("pathSpansOf", () => {
  it("lists a stage as active over its span", () => {
    expect(pathSpansOf([stage(1, 3)], 5).active).toEqual([
      [],
      [0],
      [0],
      [],
      [],
      [],
    ]);
  });

  it("lists a stage as starting at its first event", () => {
    expect(pathSpansOf([stage(2, 4)], 5).starting[2]).toEqual([0]);
  });

  it("ends the span of an open stage at the latest event", () => {
    expect(pathSpansOf([stage(1, undefined)], 3).lasts).toEqual([3]);
  });

  describe("listing where a path leaves a stage", () => {
    it("lists an ended stage as left where it ends", () => {
      expect(leftAt(stage(1, 3), 5)).toEqual([3]);
    });

    it("lists an open stage as left nowhere", () => {
      expect(leftAt(stage(1, undefined), 5)).toEqual([]);
    });

    it("lists a stage that may be left anywhere at each event after its first", () => {
      expect(leftAt(stage(1, 4, true), 5)).toEqual([2, 3, 4]);
    });

    it("lists the stages left at each event as isLeftAt has them, of those a path can be in", () => {
      const latest = 10;
      const mismatches = [1, 2, 3, 4, 5].flatMap((seed) => {
        const stages = stagesFrom(seed);
        const { leaving } = pathSpansOf(stages, latest);
        return leaving.flatMap((listed, event) => {
          const expected = stages.flatMap((each, index) =>
            isActive(each, each.start) && isLeftAt(each, event) ? [index] : [],
          );
          return listed.join() === expected.join() ? [] : [{ seed, event }];
        });
      });
      expect(mismatches).toEqual([]);
    });
  });

  describe("when a stage ends where it begins", () => {
    it("lists it as starting nowhere", () => {
      expect(pathSpansOf([stage(2, 2, true)], 5).starting[2]).toEqual([]);
    });

    it("lists it as left nowhere", () => {
      expect(leftAt(stage(2, 2, true), 5)).toEqual([]);
    });
  });
});
