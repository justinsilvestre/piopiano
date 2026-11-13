import { modBy } from "#core/basics.ts";
import * as Summary from "#state/page/scalesSummary.ts";
import type { Item } from "#state/scales/item.ts";
import type { Letter } from "#state/score/key.ts";

function item(letter: Letter): Item {
  return {
    shape: { kind: "Scale", value: { kind: "Major" } },
    start: { letter, alteration: 0 },
    hands: { kind: "OneHand", value: "RightHand" },
    range: { kind: "Octaves", value: 1 },
  };
}

describe("Page.ScalesSummary", () => {
  describe("groupBy", () => {
    it("keeps the order in which keys first appear", () => {
      expect(
        Summary.groupBy((n: number) => modBy(3, n), [1, 2, 3, 4, 5, 6]).map(
          ([key]) => key,
        ),
      ).toEqual([1, 2, 0]);
    });

    it("keeps the order of elements within a group", () => {
      expect(
        Summary.groupBy((n: number) => modBy(2, n), [1, 2, 3, 4, 5]),
      ).toEqual([
        [1, [1, 3, 5]],
        [0, [2, 4]],
      ]);
    });

    it("gives one group for one element", () => {
      expect(Summary.groupBy((n: number) => n, [1])).toHaveLength(1);
    });
  });

  describe("groupByFirstKind", () => {
    it("puts items of the same first kind in one group", () => {
      expect(
        Summary.groupByFirstKind([item("C"), item("D")]).map(
          ([, items]) => items.length,
        ),
      ).toEqual([2]);
    });
  });

  describe("levelHeading", () => {
    it("names the first level Initial level", () => {
      expect(Summary.levelHeading(0)).toBe("Initial level");
    });

    it("numbers the other levels out of eight", () => {
      expect(Summary.levelHeading(3)).toBe("Level 3 of 8");
    });
  });
});
