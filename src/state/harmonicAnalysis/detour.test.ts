import { describe, expect, it } from "vitest";
import type { Segment } from "#state/harmonicAnalysis/analysis.ts";
import { detourOf, pathWithDetour } from "#state/harmonicAnalysis/detour.ts";

const segment = (id: string, from: number, to: number): Segment => ({
  id,
  from,
  to,
});

const best = [
  segment("a", 0, 2),
  segment("b", 2, 4),
  segment("c", 4, 6),
  segment("d", 6, 8),
];

describe("detourOf", () => {
  it("keeps only the stretch where the path parts from the best path", () => {
    const path = [best[0], segment("x", 2, 5), segment("y", 5, 6), best[3]];
    expect(detourOf(best, path as Segment[]).own).toEqual([
      segment("x", 2, 5),
      segment("y", 5, 6),
    ]);
  });

  it("keeps nothing of its own for the best path itself", () => {
    expect(detourOf(best, best).own).toEqual([]);
  });

  it("keeps a path that shares nothing with the best path whole", () => {
    const path = [segment("x", 0, 8)];
    expect(detourOf(best, path).own).toEqual(path);
  });
});

describe("pathWithDetour", () => {
  const paths: readonly (readonly Segment[])[] = [
    best,
    [segment("x", 0, 8)],
    [segment("a", 0, 2), segment("x", 2, 8)],
    [segment("x", 0, 6), segment("d", 6, 8)],
    [
      segment("a", 0, 2),
      segment("x", 2, 3),
      segment("y", 3, 4),
      ...best.slice(2),
    ],
    [segment("a", 0, 2), segment("b", 2, 3)],
    [],
  ];

  for (const [index, path] of paths.entries())
    it(`gives back path ${index} from its detour`, () => {
      expect(pathWithDetour(best, detourOf(best, path))).toEqual(path);
    });
});
