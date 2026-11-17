import { describe, expect, it } from "vitest";
import type { Segment } from "#state/harmonicAnalysis/analysis.ts";
import { heldKeysByPlace } from "#state/harmonicAnalysis/engine/heldKeysByPlace.ts";
import { keyForTest } from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import type { KeyHypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";

/** A hypothesis of the major key on the tonic, opened at `start`, confirmed by a cadence where `confirmedBy` is given. */
function keyOf(
  tonic: "C" | "G" | "D",
  [start, end]: readonly [number, number | undefined],
  confirmedBy?: string,
): KeyHypothesis {
  return {
    ...keyForTest(`key:${start}:${tonic}`, [start, end]),
    key: { tonic: { letter: tonic, alter: 0 }, mode: "Major" },
    confirmedBy,
  };
}

/** The stretches over which each key is held, for the best path through the keys given. */
function heldAlong(
  path: readonly (readonly [KeyHypothesis, number, number])[],
  others: readonly KeyHypothesis[] = [],
) {
  const keys = [...path.map(([key]) => key), ...others];
  const best: readonly Segment[] = path.map(([key, from, to]) => ({
    id: key.id,
    from,
    to,
  }));
  return heldKeysByPlace(
    best,
    new Map(keys.map((each) => [each.id, each])),
    keys,
  );
}

const home = keyOf("C", [0, undefined]);

describe("heldKeysByPlace", () => {
  describe("when the best path moves to a key no cadence has confirmed", () => {
    it("holds the key it left over the stretch in the new key", () => {
      expect(
        heldAlong([
          [home, 0, 4],
          [keyOf("G", [4, undefined]), 4, 8],
        ]).get(home.id),
      ).toEqual([{ from: 4, to: 8 }]);
    });

    it("holds a hypothesis of the key left only where it lasts", () => {
      const ended = keyOf("C", [0, 6]);
      expect(
        heldAlong([
          [ended, 0, 4],
          [keyOf("G", [4, undefined]), 4, 8],
        ]).get(ended.id),
      ).toEqual([{ from: 4, to: 6 }]);
    });

    it("holds a later hypothesis of the key left", () => {
      const later = keyOf("C", [6, undefined]);
      expect(
        heldAlong(
          [
            [home, 0, 4],
            [keyOf("G", [4, undefined]), 4, 8],
          ],
          [later],
        ).get(later.id),
      ).toEqual([{ from: 6, to: 8 }]);
    });

    it("holds the key left through a second unconfirmed change", () => {
      expect(
        heldAlong([
          [home, 0, 4],
          [keyOf("G", [4, undefined]), 4, 8],
          [keyOf("D", [8, undefined]), 8, 12],
        ]).get(home.id),
      ).toEqual([
        { from: 4, to: 8 },
        { from: 8, to: 12 },
      ]);
    });
  });

  describe("when a cadence has confirmed the change", () => {
    it("holds nothing of the key left", () => {
      expect(
        heldAlong([
          [home, 0, 4],
          [keyOf("G", [4, undefined], "phrase:4:8"), 4, 8],
        ]).has(home.id),
      ).toBe(false);
    });

    it("holds the confirmed key through a later unconfirmed change", () => {
      const confirmed = keyOf("G", [4, undefined], "phrase:4:8");
      expect(
        heldAlong([
          [home, 0, 4],
          [confirmed, 4, 8],
          [keyOf("D", [8, undefined]), 8, 12],
        ]).get(confirmed.id),
      ).toEqual([{ from: 8, to: 12 }]);
    });
  });

  it("holds nothing while the best path stays in its first key", () => {
    expect(heldAlong([[home, 0, 8]]).size).toBe(0);
  });
});
