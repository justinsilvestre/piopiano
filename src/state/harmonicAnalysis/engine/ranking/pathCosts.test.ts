import { describe, expect, it } from "vitest";
import {
  backwardCosts,
  stateCostsOf,
} from "#state/harmonicAnalysis/engine/ranking/pathCosts.ts";
import { pathSpansOf } from "#state/harmonicAnalysis/engine/ranking/pathSpans.ts";
import type { Stage } from "#state/harmonicAnalysis/engine/ranking/pathStage.ts";

function stage(id: string, start: number, end: number | undefined): Stage {
  return {
    id,
    start,
    end,
    isLeftAnywhere: true,
    costAt: () => 0,
    entryCost: 1,
  };
}

function backwardOf(stages: readonly Stage[], latest: number) {
  const spans = pathSpansOf(stages, latest);
  const costAt = stateCostsOf(stages, spans, latest, () => 1);
  return backwardCosts({ stages, spans, costAt }, latest);
}

describe("backwardCosts", () => {
  describe("when a stage ends where it begins, before the latest event", () => {
    it("costs the rest of a path through the other stages as without it", () => {
      const stages = [stage("open", 0, undefined), stage("empty", 1, 1)];
      expect(backwardOf(stages, 2)(0, 0)).toBe(0);
    });
  });
});
