import { describe, expect, it } from "vitest";
import { keyForTest } from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import {
  anchorsNear,
  chainStartsNear,
  changedRanges,
  meetsAny,
  mergedRanges,
  rebuiltFrom,
} from "#state/harmonicAnalysis/engine/rebuilding.ts";

const early = keyForTest("early", [0, 4]);
const late = keyForTest("late", [10, 12]);
const changed = keyForTest("changed", [5, 8]);
const hypotheses = new Map(
  [early, late, changed].map((each) => [each.id, each]),
);
const changes = new Map([[changed.id, undefined]]);

describe("anchorsNear", () => {
  const ranges = changedRanges(changes, hypotheses, () => true, 20);

  it("takes an anchor ending next to a change", () => {
    expect(anchorsNear([early, late], changes, ranges).has(early.id)).toBe(
      true,
    );
  });

  it("leaves an anchor away from every change", () => {
    expect(anchorsNear([early, late], changes, ranges).has(late.id)).toBe(
      false,
    );
  });

  it("takes an anchor reaching the latest event, whose notes are new", () => {
    const ranges = changedRanges(new Map(), hypotheses, () => true, 11);
    expect(anchorsNear([late], new Map(), ranges).has(late.id)).toBe(true);
  });
});

describe("rebuiltFrom", () => {
  const derived = keyForTest("derived", [0, 4], [early.id]);

  it("closes what a near anchor gave before and no longer gives", () => {
    expect(
      rebuiltFrom(
        new Map(),
        [derived],
        (each) => each.restsOn[0],
        new Set([early.id]),
      ).map((each) => each.status),
    ).toEqual(["Closed"]);
  });

  it("leaves what an anchor away from every change gave", () => {
    expect(
      rebuiltFrom(new Map(), [derived], (each) => each.restsOn[0], new Set()),
    ).toEqual([]);
  });
});

describe("chainStartsNear", () => {
  const links = [early, keyForTest("middle", [4, 5]), changed];
  const leadingTo = (link: (typeof links)[number]) =>
    links.filter((each) => each.end === link.start);

  it("goes back from a change link by link", () => {
    expect(
      chainStartsNear([changed], leadingTo, changes, 5).has(early.id),
    ).toBe(true);
  });

  it("goes back no further than the longest chain", () => {
    expect(
      chainStartsNear([changed], leadingTo, changes, 1).has(early.id),
    ).toBe(false);
  });

  describe("when several links lead to each one", () => {
    const layers = [0, 1, 2, 3].map((layer) =>
      ["a", "b", "c"].map((name) =>
        keyForTest(`${name}${layer}`, [layer * 2, layer * 2 + 2]),
      ),
    );
    const all = layers.flat();

    it("goes back from each link once", () => {
      let followed = 0;
      const leadingToAll = (link: (typeof all)[number]) => {
        followed += 1;
        return all.filter((each) => each.end === link.start);
      };
      chainStartsNear(layers[3] ?? [], leadingToAll, new Map(), 12);
      expect(followed).toBe(all.length);
    });
  });
});

describe("mergedRanges", () => {
  it("joins spans that share an event, in order", () => {
    expect(
      mergedRanges([
        [8, 9],
        [0, 3],
        [3, 5],
      ]),
    ).toEqual([
      [0, 5],
      [8, 9],
    ]);
  });

  it("keeps a span with no end open to the end", () => {
    expect(
      mergedRanges([
        [4, Number.POSITIVE_INFINITY],
        [6, 7],
      ]),
    ).toEqual([[4, Number.POSITIVE_INFINITY]]);
  });
});

describe("meetsAny", () => {
  const ranges = {
    merged: mergedRanges([
      [2, 4],
      [10, 12],
    ]),
  };

  it("is true of a span overlapping one of the ranges", () => {
    expect(meetsAny(ranges, [4, 6])).toBe(true);
  });

  it("is false of a span between the ranges", () => {
    expect(meetsAny(ranges, [5, 9])).toBe(false);
  });

  it("is false of a span after every range", () => {
    expect(meetsAny(ranges, [13, 20])).toBe(false);
  });

  it("is true of a span covering a whole range", () => {
    expect(meetsAny(ranges, [0, 20])).toBe(true);
  });
});
