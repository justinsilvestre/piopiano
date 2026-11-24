import { describe, expect, it } from "vitest";
import type { Segment } from "#state/harmonicAnalysis/analysis.ts";
import { detourOf } from "#state/harmonicAnalysis/detour.ts";
import {
  clippedBefore,
  detourAfter,
  joinedPaths,
} from "#state/harmonicAnalysis/engine/ranking/settledPath.ts";

const segment = (id: string, from: number, to: number): Segment => ({
  id,
  from,
  to,
});

describe("clippedBefore", () => {
  it("keeps the segments before the event, cutting the one across it", () => {
    expect(clippedBefore([segment("a", 0, 3), segment("b", 3, 7)], 5)).toEqual([
      segment("a", 0, 3),
      segment("b", 3, 5),
    ]);
  });

  it("leaves out the segments from the event on", () => {
    expect(clippedBefore([segment("a", 0, 3), segment("b", 3, 7)], 3)).toEqual([
      segment("a", 0, 3),
    ]);
  });
});

describe("joinedPaths", () => {
  it("joins a hypothesis taken on across the meeting into one segment", () => {
    expect(
      joinedPaths(
        [segment("a", 0, 3), segment("b", 3, 5)],
        [segment("b", 5, 9)],
      ),
    ).toEqual([segment("a", 0, 3), segment("b", 3, 9)]);
  });

  it("keeps a different hypothesis after the meeting apart", () => {
    expect(joinedPaths([segment("a", 0, 5)], [segment("c", 5, 9)])).toEqual([
      segment("a", 0, 5),
      segment("c", 5, 9),
    ]);
  });

  it("gives the later path alone after nothing", () => {
    expect(joinedPaths([], [segment("c", 5, 9)])).toEqual([segment("c", 5, 9)]);
  });
});

describe("detourAfter", () => {
  const settled = [segment("a", 0, 3), segment("b", 3, 5)];
  const best = [segment("b", 5, 7), segment("c", 7, 9), segment("d", 9, 12)];
  const path = [segment("b", 5, 7), segment("e", 7, 9), segment("d", 9, 12)];

  it("gives the detour the whole paths give", () => {
    expect(detourAfter(settled, best, path)).toEqual(
      detourOf(joinedPaths(settled, best), joinedPaths(settled, path)),
    );
  });
});
