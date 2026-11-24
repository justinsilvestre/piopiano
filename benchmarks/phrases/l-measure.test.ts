import { describe, expect, it } from "vitest";
import { lScoresOf, tripleCountsOf } from "./l-measure";

/** Eight frames: the whole, two halves, and four quarters. */
const THREE_LEVELS = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 1, 1, 1, 1],
  [0, 0, 1, 1, 2, 2, 3, 3],
];

describe("tripleCountsOf", () => {
  it("counts the triples of two hand-made hierarchies", () => {
    expect(
      tripleCountsOf(
        [
          [0, 0, 0, 0],
          [0, 0, 1, 1],
        ],
        [
          [0, 0, 0, 0],
          [0, 1, 1, 1],
        ],
      ),
    ).toEqual({ reference: 16, estimate: 12, shared: 6 });
  });

  it("finds no triples in a hierarchy of the whole alone", () => {
    expect(
      tripleCountsOf(THREE_LEVELS, [[0, 0, 0, 0, 0, 0, 0, 0]]).estimate,
    ).toBe(0);
  });

  it("counts as many triples as a count of every triple one by one", () => {
    const estimate = [
      [0, 0, 0, 0, 0, 0, 0, 0],
      [0, 0, 0, 1, 1, 1, 2, 2],
      [0, 1, 1, 2, 2, 3, 3, 4],
    ];
    expect(tripleCountsOf(THREE_LEVELS, estimate)).toEqual(
      tripleCountsOneByOne(THREE_LEVELS, estimate),
    );
  });
});

describe("lScoresOf", () => {
  it("scores an identical hierarchy 1", () => {
    expect(lScoresOf(tripleCountsOf(THREE_LEVELS, THREE_LEVELS)).f).toBe(1);
  });

  it("gives the share of the estimate's triples the reference has as L-precision", () => {
    expect(
      lScoresOf({ reference: 16, estimate: 12, shared: 6 }).precision,
    ).toBe(0.5);
  });

  it("gives the share of the reference's triples the estimate has as L-recall", () => {
    expect(lScoresOf({ reference: 16, estimate: 12, shared: 6 }).recall).toBe(
      0.375,
    );
  });

  it("gives levels that do not nest a score below 1", () => {
    expect(
      lScoresOf(
        tripleCountsOf(THREE_LEVELS, [
          [0, 0, 0, 0, 0, 0, 0, 0],
          [0, 0, 0, 0, 1, 1, 1, 1],
          [0, 1, 1, 2, 2, 3, 3, 4],
        ]),
      ).f,
    ).toBeLessThan(1);
  });

  it("scores 0 where the estimate has no triples", () => {
    expect(lScoresOf({ reference: 16, estimate: 0, shared: 0 }).f).toBe(0);
  });
});

type Levels = readonly (readonly number[])[];

/** Counts the triples by visiting each of them, as the definition reads. */
function tripleCountsOneByOne(reference: Levels, estimate: Levels) {
  const meet = (levels: Levels, one: number, other: number) =>
    levels.reduce(
      (deepest, level, index) =>
        level[one] === level[other] ? index + 1 : deepest,
      0,
    );
  const frames = reference[0]?.length ?? 0;
  const counts = { reference: 0, estimate: 0, shared: 0 };
  for (let q = 0; q < frames; q++)
    for (let i = 0; i < frames; i++)
      for (let j = 0; j < frames; j++) {
        const isReference = meet(reference, q, i) > meet(reference, q, j);
        const isEstimate = meet(estimate, q, i) > meet(estimate, q, j);
        counts.reference += isReference ? 1 : 0;
        counts.estimate += isEstimate ? 1 : 0;
        counts.shared += isReference && isEstimate ? 1 : 0;
      }
  return counts;
}
