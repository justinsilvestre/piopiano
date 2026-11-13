import fc from "fast-check";
import { equals } from "#core/equals.ts";
import { initialSeed } from "#core/random.ts";
import {
  arpeggio,
  chromatic,
  scaleC,
  scaleD,
} from "#state/scales/attemptFixtures.ts";
import * as Check from "#state/scales/check.ts";
import type { Item as ItemType } from "#state/scales/item.ts";
import * as Item from "#state/scales/item.ts";
import * as Kind from "#state/scales/kind.ts";
import * as Level from "#state/scales/level.ts";
import * as Requirements from "#state/scales/requirements.ts";

const items = [scaleC, scaleD, arpeggio, chromatic];

function pickedFrom(
  seedValue: number,
  candidates: readonly ItemType[],
): ItemType[] {
  return Check.choose(initialSeed(seedValue), candidates)[0];
}

function kindIds(candidates: readonly ItemType[]): string[] {
  return candidates.flatMap(Item.kinds).map(Kind.id);
}

function distinctCount(values: readonly string[]): number {
  return new Set(values).size;
}

describe("Scales.Check.choose", () => {
  it("picks items that cover every kind of the level", () => {
    fc.assert(
      fc.property(fc.integer(), (seedValue) => {
        expect(distinctCount(kindIds(pickedFrom(seedValue, items)))).toEqual(
          distinctCount(kindIds(items)),
        );
      }),
    );
  });

  it("picks no item whose kinds an earlier pick already covers", () => {
    fc.assert(
      fc.property(fc.integer(), (seedValue) => {
        expect(pickedFrom(seedValue, items).length).toBeLessThanOrEqual(
          distinctCount(kindIds(items)),
        );
      }),
    );
  });

  it("picks only items of the level", () => {
    fc.assert(
      fc.property(fc.integer(), (seedValue) => {
        expect(
          pickedFrom(seedValue, items).every((item) =>
            items.some((other) => equals(other, item)),
          ),
        ).toEqual(true);
      }),
    );
  });

  it("picks an item covering two kinds once for both", () => {
    fc.assert(
      fc.property(fc.integer(), (seedValue) => {
        expect(pickedFrom(seedValue, [chromatic]).length).toEqual(1);
      }),
    );
  });

  it("picks the only item of a kind", () => {
    expect(pickedFrom(1, [arpeggio])).toEqual([arpeggio]);
  });

  it("picks nothing from an empty level", () => {
    expect(pickedFrom(1, [])).toEqual([]);
  });

  it("gives the same picks for the same seed", () => {
    expect(pickedFrom(7, items)).toEqual(pickedFrom(7, items));
  });

  describe("with the items of every level", () => {
    it("picks items that cover every kind of the level", () => {
      fc.assert(
        fc.property(fc.integer(), (seedValue) => {
          expect(
            Level.all.filter(
              (level) =>
                distinctCount(
                  kindIds(pickedFrom(seedValue, Requirements.forLevel(level))),
                ) !== distinctCount(kindIds(Requirements.forLevel(level))),
            ),
          ).toEqual([]);
        }),
      );
    });

    it("picks at most one item for each kind of the level", () => {
      fc.assert(
        fc.property(fc.integer(), (seedValue) => {
          expect(
            Level.all.filter(
              (level) =>
                pickedFrom(seedValue, Requirements.forLevel(level)).length >
                distinctCount(kindIds(Requirements.forLevel(level))),
            ),
          ).toEqual([]);
        }),
      );
    });
  });
});
